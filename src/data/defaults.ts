import type {
  ConsultationRow,
  PatientCase,
  PatientScenario,
  PortalConfig,
  ReciclagemModuleDef,
  ReciclagemPersonProgress,
  ReciclagemStatus,
  RoteiroRule,
  TeamMember,
  TenureBracket,
  TraineeDayDef,
  TraineeProgressStore,
  TraineeQuestionRaw,
  TraineeSummary,
  TrilhaStage,
} from '../types';
import {
  addMinutesToNow,
  deptKey,
  fillTemplate,
  getTodayMeta,
  isClosingCheckInQuestion,
  isOperatorClosingMessage,
  isOperatorEchoingOrQuestioningOnly,
  isPatientResolutionAck,
  norm,
  normalizeConsultationTipo,
  nowTime,
  pad,
  resolveEffectiveConsultationStatus,
} from '../utils/helpers';

export const TRAIN_DEPTS = [
  { key: 'solicitacoes', nome: 'Solicitações' },
  { key: 'geral', nome: 'Chat geral' },
  { key: 'agendamento', nome: 'Agendamento' },
  { key: 'confirmacao', nome: 'Consulta Médica - Confirmação' },
  { key: 'andamento', nome: 'Consulta Médica - Em andamento' },
  { key: 'reagendamento', nome: 'Reagendamento' },
  { key: 'medicos', nome: 'Suporte aos médicos' },
  { key: 'reciclagem_hard', nome: 'Reciclagem · Casos Difíceis' },
] as const;

export const MEDS = [
  'Afrânio Loures Bandeira Dias',
  'Aléxia Ribeiro Silva',
  'Aléxia Sousa Dias',
  'Ana Beatriz Nery Faria de Paiva',
  'Ana Carolina Mourão Passos',
  'Ana Flavia Filipczak',
  'André Felício Massi Trota Oliveira',
  'Antonio Victor de Souza Medrado',
  'Arthur Ribeiro de Carvalho',
  'Beatriz Gonçalves Bertani',
  'Beatriz Siciliano',
  'Bernardo Amorim Pereira de Carvalho Moura',
  'Bianca Zattar de Mello Barreto',
  'Breno Pereira',
  'Bruno dos Santos Marquez Neira',
  'Caio Mancilha Pivato Villela',
  'Caio Márcio Dias da Silva',
  'Caio Marques Ramos',
  'Caio Vivas de Andrade',
  'Caique Ferreira',
  'Camila Pizarro Dantas',
  'Camila Teixeira dos Santos Gonçalves Minervino',
  'Carla Helena Silva Machado',
  'Carlos Henrique de Paiva Carvalho Filho',
  'Clara Mouchrek Granha',
  'Clara Sinder Barroso',
  'Dalila Valente Oliveira',
  'Daniel Moraes da Silva',
  'David Curi Barbosa Izoton Cabral',
  'Dayara Carla Sobrinho de Lima',
  'Douglas Antônio Bissani',
  'Eduardo Olyntho Machado',
  'Elis Miranda Mau Godinho',
  'Eloisa Maria Pontarolo Gomes',
  'Emanuela Dias Dotto Breves',
  'Endi Guabiraba Silva',
  'Erick Alves Miranda',
  'Fábio da Silva Santos',
  'Felipe Alves Vieira',
  'Felipe de Lima Figueiredo',
  'Felipe Silva de Moura',
  'Fellipe Cruz Navi dos Santos',
  'Flavia Lima de Weck',
  'Gabriel Brahim Mendes',
  'Gabriel de Senna Korpar',
  'Gabriel Gonçalves de Souza',
  'Gabriel Lazaretti Mardegan',
  'Gabriel Lopes Esteves',
  'Gabriel Miguel de Abreu',
  'Gabriel Silva Robert',
  'Gabriela Gusmão de Lima',
  'Gabriele Tairine Andreacci',
  'Giane Gali Rodrigues',
  'Giovana Baduy Zanchet',
  'Giovanna Costa Smanio Pinto',
  'Guilherme Campos Silva',
  'Guilherme de Sousa Lucchesi',
  'Guilherme Marques de Souza',
  'Guilherme Ruivo Ribeiro',
  'Gustavo Campos Monteiro de Castro',
  'Helerson de Araujo Leite',
  'Henrique Zanon Alves da Mata',
  'Isabela de Lima Figueiredo',
  'Isabela De Oliveira Ururahy',
  'Isadora Almeida Ferreira',
  'Jadison Yuji Tezuka',
  'Joana Rossi Germiniani',
  'João Maurício Peres Braga',
  'João Pedro Lombardi',
  'João Victor Barreto de Alvarenga',
  'Jordana Brandão de Souza',
  'Júlia Amatto Saloca',
  'Julia Hoepers Willemann',
  'Júlia Maria Cardoso da Silva',
  'Juliana Goulart Reyner',
  'Ketlin Dick Zilnyk',
  'Larissa Gabriele Fausto Silva',
  'Larissa Novaes Rezende Costa Campos',
  'Leonardo Vinícius Sousa Oliveira',
  'Letícia Iamada Porto',
  'Letícia Martins Queiroz',
  'Livia Alves Padão',
  'Lorena Batista Boeing',
  'Lucas Buainain Khouri',
  'Lucas Gouveia Ibelli',
  'Lucas Ramos Facci',
  'Luis Carlos Guedes Junior',
  'Luiz Alberto Sobral Teixeira',
  'Luiz Henrique Gonçalves dos Santos',
  'Luiza Sa Turner de Carvalho',
  'Marden Philipe Medeiros Silva',
  'Maria Clara Froes Weinem',
  'Maria Eduarda Lobão Gomes Viana',
  'Maria Eduarda Louro Barbosa',
  'Maria Eduarda Mesquita Moraes',
  'Maria Eduarda Oliveira de Macedo',
  'Maria Luísa Rodrigues e Silva',
  'Mariana do Espírito Santo e Santos',
  'Mariana Olszewski Gomes',
  'Matheus Matos Costa',
  'Matheus Mendes da Fonseca',
  'Maurício Rodrigues Rebola',
  'Milena Augusta Fonseca Cabral',
  'Millena Erquecia Moreira',
  'Murilo Rahal Tauil',
  'Natália Alves Bortolamedi',
  'Paula Bessa Ferreira de Carvalho',
  'Paula Danielly Matos Souza',
  'Paula Juliane Zanin',
  'Paula Maria Assenço de Matos',
  'Pedro Carvalho Nogueira',
  'Pedro Costa Nunes',
  'Pedro Henrique Capoani Hilgert',
  'Pedro Luiz Scalco França Pinto',
  'Pedro Somma Pereira',
  'Pietra Thomazini Teodoro',
  'Rafael Campos do Nascimento',
  'Rafael de Oliveira Inacio',
  'Rafael Oliveira da Silva Gonçalves',
  'Raphael De Freitas Lima Aguiar Mariz',
  'Renan de Souza Domingos da Silva',
  'Renato Costa Smanio Pinto',
  'Ricardo Pizarro Drummond Rodrigues Gonçalves',
  'Roberta Carvalho Valença Dos Santos',
];

const FEMALE_DOCTOR_FIRST_NAMES = new Set([
  'alexia',
  'ana',
  'beatriz',
  'bianca',
  'camila',
  'carla',
  'clara',
  'dalila',
  'dayara',
  'elis',
  'eloisa',
  'emanuela',
  'endi',
  'flavia',
  'gabriela',
  'gabriele',
  'giane',
  'giovana',
  'giovanna',
  'helena',
  'isabela',
  'isadora',
  'joana',
  'jordana',
  'julia',
  'juliana',
  'ketlin',
  'larissa',
  'leticia',
  'livia',
  'lorena',
  'luiza',
  'maria',
  'mariana',
  'milena',
  'millena',
  'natalia',
  'paula',
  'pietra',
  'roberta',
  'simone',
  'thais',
  'thiany',
  'victoria',
  'yanna',
]);

export function inferDoctorGender(name: string): 'Feminino' | 'Masculino' {
  const trimmed = String(name || '').trim();
  if (/^Dra\./i.test(trimmed)) return 'Feminino';
  if (/^Dr\./i.test(trimmed)) return 'Masculino';
  const firstWord = norm(trimmed.replace(/^Dra?\.\s*/i, '').split(/\s+/)[0] || '');
  return FEMALE_DOCTOR_FIRST_NAMES.has(firstWord) ? 'Feminino' : 'Masculino';
}

const FIRST_NAMES = [
  'Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gabriela', 'Heitor', 'Isabela', 'João',
  'Karen', 'Lucas', 'Marina', 'Nicolas', 'Olívia', 'Paulo', 'Renata', 'Rafael', 'Sofia', 'Tiago',
  'Vitória', 'Vitor', 'Wesley', 'Yasmin', 'Zélia', 'Alice', 'Bernardo', 'Cecília', 'Davi', 'Estela',
  'Murilo', 'Lívia', 'Otávio', 'Priscila', 'Samuel', 'Tânia', 'Caio', 'Luana', 'Mateus', 'Joana',
  'Pedro', 'Helena',
];

const FEMALE_FIRST_NAMES = new Set([
  'Ana', 'Carla', 'Elisa', 'Gabriela', 'Isabela', 'Karen', 'Marina', 'Olívia', 'Renata', 'Sofia',
  'Vitória', 'Yasmin', 'Zélia', 'Alice', 'Cecília', 'Estela', 'Lívia', 'Priscila', 'Tânia', 'Luana',
  'Joana', 'Helena',
]);

const LAST_NAMES = [
  'Moreira', 'Teixeira', 'Lacerda', 'Fontes', 'Prado', 'Rangel', 'Siqueira',
  'Bastos', 'Viana', 'Couto', 'Paixão', 'Aragão', 'Seixas', 'Quintela',
];

const TIPOS_CONSULTA = ['Primeira consulta', 'Recorrência'];

export const SOL_TIPOS = [
  'Ajustar nome',
  'Alteração Cadastral',
  'Aumentar quantidade',
  'Dúvida',
  'Emissão/Alteração para Nota Fiscal',
  'Encaminhamento',
  'Exames',
  'Incluir CPF',
  'Incluir medicamento',
  'Posologia e orientações',
  'Princípio ativo',
  'Receita incompleta',
  'Receita incorreta',
  'Renovação de receita',
  'Traduzir receita',
  'Trocar fabricante',
  'Trocar medicamento',
  'Trocar para associação',
  'Unificar receita',
  'Outro',
];

export const OBSERVACAO_SOLICITACAO_EXEMPLOS: Array<{
  label: string;
  motivo: string;
  texto: string;
}> = [
  {
    label: 'Incluir CPF (Exemplo oficial)',
    motivo: 'Incluir CPF',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita a inclusão do CPF, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Ajustar nome',
    motivo: 'Ajustar nome',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita a correção da grafia do nome completo na receita conforme documento oficial em anexo, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Trocar medicamento',
    motivo: 'Trocar medicamento',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita avaliação para troca do medicamento prescrito por alternativa equivalente em estoque, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Trocar para associação',
    motivo: 'Trocar para associação',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente entrou em contato solicitando avaliar alteração do produto importado para associação nacional. Caso seja necessária nova avaliação médica, fico no aguardo da orientação.\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Aumentar quantidade',
    motivo: 'Aumentar quantidade',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita aumento na quantidade de frascos prescritos na receita atual para dar sequência ao tratamento, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Incluir medicamento',
    motivo: 'Incluir medicamento',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente gostaria de verificar a possibilidade de inclusão de um medicamento complementar na receita atual, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Posologia e orientações',
    motivo: 'Posologia e orientações',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente entrou em contato com dúvida sobre a progressão de gotas/posologia prescrita. Poderia nos orientar para repassarmos corretamente?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Traduzir receita',
    motivo: 'Traduzir receita',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita a tradução/reemissão da receita em português para conferência do tratamento e trâmite de importação, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Renovação de receita',
    motivo: 'Renovação de receita',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nA receita anterior do paciente está com validade expirada/a vencer e ele solicita orientação para renovação da prescrição, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Trocar fabricante',
    motivo: 'Trocar fabricante',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita alteração apenas do fabricante mantendo o mesmo princípio ativo e concentração devido à disponibilidade em estoque, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Receita incompleta',
    motivo: 'Receita incompleta',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nIdentificamos que a receita em anexo ficou sem todas as informações obrigatórias (posologia/concentração/assinatura). Poderia complementar e reemitir, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Receita incorreta',
    motivo: 'Receita incorreta',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente sinalizou uma divergência na prescrição emitida (item/concentração diferente do alinhado em consulta). Poderia revisar e corrigir, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Unificar receita',
    motivo: 'Unificar receita',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente possui mais de uma receita emitida para o mesmo tratamento e solicita unificar os itens em um único documento para facilitar a compra/ANVISA, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Princípio ativo',
    motivo: 'Princípio ativo',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita revisão da descrição do princípio ativo na prescrição para adequação às exigências da ANVISA/farmácia, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Alteração Cadastral',
    motivo: 'Alteração Cadastral',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente realizou atualização cadastral (endereço/data de nascimento/responsável) e solicita reemissão da receita com os dados corrigidos, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Emissão/Alteração para Nota Fiscal',
    motivo: 'Emissão/Alteração para Nota Fiscal',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita emissão ou ajuste dos dados da Nota Fiscal referente ao atendimento médico realizado, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Encaminhamento',
    motivo: 'Encaminhamento',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente solicita laudo ou carta de encaminhamento médico para acompanhamento complementar, conforme histórico clínico da consulta, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Exames',
    motivo: 'Exames',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente encaminhou resultados de exames em anexo (ou solicita pedido de exames) para avaliação médica, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Dúvida',
    motivo: 'Dúvida',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nO paciente trouxe uma dúvida clínica sobre o uso combinado com sua medicação contínua atual. Poderia nos orientar como responder, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
  {
    label: 'Outro',
    motivo: 'Outro',
    texto:
      'Boa tarde, Dr.! Tudo bem?\n\nEncaminho a solicitação do paciente para análise médica conforme contexto descrito abaixo e anexos vinculados, por gentileza?\n\nObrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!',
  },
];

export const DEFAULT_LEADERSHIP = {
  coordenadora: 'Iris',
  lideranca: 'Katlen Pfeifer',
  liderancaTreinamento: 'Stephanye',
  treinadora: 'Andréia',
};

export const OFFICIAL_SUBSETORES_VERSION = '2026-11-30-manuais-v4';

export const CLICKCHAT_DEPARTMENTS = [
  'Consulta Médica',
  'Consulta Médica - Agendamento',
  'Consulta Médica - Confirmação',
  'Consulta Médica - Em Andamento',
  'Consulta Médica - Reagendamento',
  'Atendimento Geral',
  'Atendimento Inicial',
  'Atendimento Inicial - Clico',
  'Atendimento Inicial - Clico novo',
  'ClickChat',
  'Documentação - Anvisa Teste',
  'Documentaçao - Chat',
  'Documentaçao - Chat ANVISA',
  'Documentaçao - Chat DOCS PENDENTES',
  'Documentação - Em Analise',
  'Documentação - Em Analise Teste',
  'Documentação - Geral',
  'Entrega',
  'Inovação',
  'Médicos',
  'Pós-venda',
  'Pós-venda - AGENDAMENTO',
  'Pós-venda - GERAL',
  'Pós-venda - RECORRÊNCIA',
  'Receita e Orçamento',
  'Sistema',
  'TROCA PLANNTZ - DOCUMENTAÇÃO',
] as const;

export const DEFAULT_CONFIG: PortalConfig = {
  portalNome: 'Central de Treinamentos',
  portalSub: 'Programa Trainee · Básico ao Avançado',
  lideranca: DEFAULT_LEADERSHIP,
  madrinha: {
    nome: 'Andréia',
    cargo: 'Treinadora · ClickCannabis',
    aviso:
      'Acompanhamento oficial ClickCannabis: Treinadora Andréia conduz os treinamentos práticos junto à Liderança em treinamento Stephanye, Liderança Katlen Pfeifer e Coordenadora Iris.',
  },
  promocao:
    'A evolução de cada colaboradora é acompanhada individualmente pela Treinadora (Andréia), Liderança em treinamento (Stephanye), Liderança (Katlen Pfeifer) e Coordenação (Iris) com base no desempenho nas simulações, notas das provas e entregas do dia a dia.',
  filtroDepartamentos: [
    'Todos',
    'Chat geral',
    'Agendamento',
    'Consulta Médica - Confirmação',
    'Consulta Médica - Em andamento',
    'Reagendamento',
    'Suporte aos médicos',
    'Reciclagem · Casos Difíceis',
  ],
  encaminharDepartamentos: [...CLICKCHAT_DEPARTMENTS, 'Solicitações'],
  guia: [
    {
      titulo: 'Lembrete da consulta',
      quando: '4.1 · Dia anterior',
      texto: 'Link de confirmação enviado um dia antes, para reforçar o compromisso com o horário.',
      detalhe:
        'O paciente recebe o link de confirmação um dia antes da data da consulta, com o objetivo de reforçar o compromisso com o horário previamente agendado.\n\nEssa confirmação é especialmente importante quando a consulta é marcada com vários dias de antecedência: ajuda na organização da agenda e reduz as faltas.',
    },
    {
      titulo: 'Lembrete no dia da consulta',
      quando: '4.2 · 07:00 e 2h antes',
      texto: 'Dois lembretes antes do lembrete final: às 07:00 e 2 horas antes do horário.',
      detalhe:
        'No dia da consulta, são enviados dois lembretes antes do lembrete final.\n\nPrimeiro lembrete (07:00): traz duas opções de resposta, para o paciente informar se "Está tudo certo para hoje!" ou se "Gostaria de tirar dúvidas".\n\nSegundo lembrete (2 horas antes): avisa que o link de acesso chega antes do início do atendimento, com as orientações:\n1. Clique para acessar a sala.\n2. Autorize o uso da câmera e do microfone.\n3. Aguarde o médico na sala.\n\nEssas instruções tranquilizam o paciente e o preparam para a consulta.',
    },
    {
      titulo: 'Lembrete final com link de acesso',
      quando: '4.3 · Antes do horário',
      texto: 'Link de acesso com o horário e a recomendação de um ambiente tranquilo.',
      detalhe:
        'Antes do horário agendado, enviamos ao paciente o link de acesso à consulta, informando o horário e reforçando a importância de estar em um ambiente tranquilo e confortável.\n\nAssim o paciente consegue esclarecer suas dúvidas com atenção e qualidade durante o atendimento médico.',
    },
    {
      titulo: 'Confirmação da agenda',
      quando: '4.4 · Todo o expediente',
      texto: 'Confirmação ativa: ligação, pedido de contato e registro de todas as tentativas.',
      detalhe:
        'Durante todo o expediente, fazemos a confirmação ativa das consultas, verificando se o paciente confirmou algum dos lembretes enviados.\n\nSe o paciente não entrou em contato no dia da consulta, ligamos para confirmar se está tudo certo para o atendimento no horário agendado. Se ele não atender, enviamos uma solicitação de contato e registramos todas as tentativas em anotação.\n\nEsses registros são fundamentais para a organização interna: permitem que o próximo atendente conheça todo o histórico de contato e o andamento do atendimento do paciente no chat.',
    },
  ],
  atalhos: [
    {
      cmd: '/importante',
      texto:
        '⏰ Importante:\nTemos uma tolerância de até 5 minutos de atraso na consulta!\nCaso precise reagendar com menos de 2 horas de antecedência ou falte à consulta, será necessário realizar um novo pagamento. 😉',
    },
    {
      cmd: '/confirmacao',
      texto:
        'CONSULTA CONFIRMADA!\nDaqui a pouco estaremos te esperando.\nFique atento ao WhatsApp: 10 minutos antes da consulta, enviaremos seu link de acesso. 💚',
    },
    {
      cmd: '/acesso',
      texto:
        "Conseguiu acessar a consulta? Lembrando que é necessário permitir o acesso à câmera e ao microfone e, em seguida, clicar em 'Entrar na consulta'. Caso esteja com qualquer dificuldade, é só nos informar que iremos ajudá-lo(a).",
    },
    {
      cmd: '/aguarde',
      texto:
        'Perfeito! O médico encontra-se finalizando a consulta anterior e, em breve, irá acessar. Peço, por gentileza, que aguarde na sala. 😊',
    },
    {
      cmd: '/devido',
      texto:
        'Devido à disponibilidade do médico, para reagendamentos sem aviso prévio (2h) ou em caso de falta à consulta, é cobrado o valor de uma nova consulta. Gostaria de seguir com o reagendamento ou podemos manter o seu horário original?',
    },
    {
      cmd: '/aguarde2',
      texto: 'Por favor, aguarde só mais um instante, que o Dr(a). já vai acessar sua consulta! 😊',
    },
    {
      cmd: '/faltou',
      texto:
        '{$first_name}, vimos que não conseguiu comparecer à sua consulta. Caso queira realizar um novo agendamento, estamos à disposição! 📅😊',
    },
  ],
  templates: {
    agendamento:
      'Template meta enviado.\n\nSua consulta está agendada!\nDados do agendamento:\n\n📅 Data: {data}\n🕐 Horário: {hora}\n\nPodemos seguir com o processo? Fico no seu aguardo.',
    lembrete7h:
      'Template meta enviado.\n\nBom dia, {$first_name}! 😊\nHoje você tem sua consulta aqui na Click! 💚\n\nGostaria de confirmar se está tudo certo ou se resta alguma dúvida que eu ainda posso te ajudar? | [ Tudo certo para hoje! ] | [ Gostaria de tirar dúvidas ]',
    lembrete2h:
      'Template meta enviado.\n\nPodemos confirmar sua consulta?\n\nO link de acesso será enviado por aqui dez minutos antes do horário agendado. Assim que receber, basta clicar no link, entrar na sala e aguardar o médico.\n\nEstá tudo certo para sua consulta? 👇 | [ Confirmar presença! ] | [ Falar com o suporte. ]',
    acesso:
      'Template meta enviado.\n\nA consulta médica está prestes a começar.\n\n🕐 Horário: {hora}\n\nLink de acesso 👇\n\n{link}\n\nCertifique-se de estar em um lugar tranquilo e confortável.',
  },
  niveis: [
    { nome: 'Trainee · Dia 1 (Básico)', desc: 'Chat geral, Agendamento e Reagendamento sob supervisão.' },
    { nome: 'Trainee · Dia 2 (Intermediário)', desc: 'Confirmação ativa, Suporte ao paciente e Suporte médico.' },
    { nome: 'Trainee · Dia 3 (Avançado)', desc: 'Solicitações, passagem de turno e auditoria de qualidade.' },
    { nome: 'Analista Júnior Certificada', desc: 'Aprovada na Prova Final (90%+) com autonomia operacional.' },
    { nome: 'Analista Sênior / Madrinha', desc: 'Referência em crises e formação de novas turmas.' },
  ],
  aprimorarPadrao: [
    'Registrar todas as tentativas de contato nas notas internas com data, hora e canal',
    'Usar o atalho exato em cada etapa (/importante, /confirmacao, /acesso, /aguarde, /aguarde2, /devido, /faltou)',
    'Nunca orientar posologia ou alteração de dose: abrir Solicitação ao médico responsável',
  ],
  subsetores: [
    {
      tour: 'geral',
      nome: 'Chat geral',
      desc: 'Triagem completa no ClickChat, Diálogos Favoritos, regras clínicas e botão Suporte.',
      passos:
        'Acesse Chat › Departamentos › Chat geral, filtre "Não lidos" e ordene por Atualização: Mais antigos.\nLeia todo o histórico, Dados do Atendimento, Atributos e o último Diálogo API / Template meta antes de responder.\nResponda da mensagem mais antiga à mais nova usando Diálogos Favoritos (Executar ▷), atalho /link e modo Nota (fixe notas cruciais).\nRegras: Click não prescreve flores (só gomas, óleos e soft gels); consulta ~20 min; tolerância 5 min; janela 24h fechada usa INICIAL - Solicitação de Contato.\nResultado de exame abre Solicitação ao médico (3 dias úteis, marcar "Solicitação Aberta"); erros no sistema vão no botão Suporte com print/gravação.\nAo encaminhar para outro setor mantenha como Não lido; se concluir no Geral, salve a Nota e mude o status para Resolvido.',
    },
    {
      tour: 'agendamento',
      nome: 'Pipe e Agendamento',
      desc: 'Pipeline de não agendados (Home › Acesso Rápido › Pipeline) e caixa Consulta Médica - Agendamento.',
      passos:
        'Para o Pipe: acesse Home › Acesso Rápido › Seta seguinte › Pipeline (Ativos › Aguardando Agendamento) e priorize os +4 semanas.\nNa caixa Consulta Médica - Agendamento, confirme pagamento aprovado e verifique se o paciente é Primeira consulta ou Recorrência.\nEntre em contato proativamente e lembre que o link pós-pagamento libera apenas Hoje; outra data exige agendamento manual pela equipe.\nAntes de concluir o agendamento manual, colete obrigatoriamente Nome completo, E-mail e CPF do paciente.\nApós reservar o horário (priorizando mesmo médico no retorno), envie /importante com tolerância de 5 min e regra de 2h.\nRegistre médico, data e horário na nota interna; ao agendar, a consulta vai direto para o departamento Consulta médica (Chat geral).',
    },
    {
      tour: 'confirmacao',
      nome: 'Confirmação',
      desc: 'Régua 4.1–4.4, contato ativo (ligar/áudio), antecipação 2h, Anamnese e padrão de cadastro.',
      passos:
        'Em Todas as consultas, remova a tag "Confirmadas" no X, filtre data/horário e exiba 50 linhas; nos 3 pontinhos clique em Acessar chat.\nAcompanhe os marcos 4.1 (véspera), 4.2 (07:00 e 2h antes) e 4.3 (link 10 min antes); quando confirmar, envie apenas /confirmacao e o paciente continua no chat.\nCap. 01: sem contato hoje → LIGAR (nunca deixe de ligar); resposta > 3h → áudio; janela 24h fechada → Solicitação de contato + anotar tentativas.\nCap. 02 e 03: notando risco de falta, avise o Reagendamento no prazo de 2h; cobre a Anamnese e reforce /importante.\nCap. 04: mantenha cadastro com nome completo e apenas 1ª letra maiúscula, sem abreviação, CAPS LOCK ou emojis.\nO paciente continua na caixa de Confirmação: só altere o departamento se ele solicitar reagendamento ou outra informação de outro setor.',
    },
    {
      tour: 'andamento',
      nome: 'Suporte aos pacientes (em andamento e aguardando)',
      desc: 'Acompanhamento V11: fluxo em 6 passos, contingência Meet, faltas, sem receita e queda do CFM.',
      passos:
        'O link 10 min antes traz o chat para "Consulta médica - em atendimento". Responda tudo e mantenha o Chat Sempre Limpo (Meet se o link falhar).\n10 min antes: /conseguiu (câmera/microfone). No horário: /lembrando + áudio + ligação anotando tentativa. Entrou: /andamento + status Aguardando.\nFalta 1ª consulta: nota "FALTA", /faltou, Não lido → Consulta médica - Reagendamento.\nFalta Retorno: nota "FALTA", Dept Pós-vendas → Agendamento, Resp. Gabriela Mello, Em atendimento, Não lido.\nAcesso pós-tolerância (1ª): informe encerramento, nota "paciente acessou após o prazo de tolerância", Reagendamento (Resp. Andreia), Não lido.\nSem receita (Ver histórico no CRM): nota "sem receita, consulta de retorno", /sem receita, Pós-vendas → Recorrência, Resp. Bianca, Em atendimento, Não lido.\nQueda do CFM ou atraso na receita: mantenha Aguardando, envie /24 horas ou /site fora e escale no Trello se demorar.',
    },
    {
      tour: 'reagendamento',
      nome: 'Reagendamento',
      desc: 'Fluxo em 5 etapas, regra das 2h (/devido), exceções <1h, fora de horário e regra pediátrica.',
      passos:
        'Confira nome, médico, data e horário em Atributos antes de analisar o prazo e consultar a agenda.\nRegra padrão: ≥ 2h de antecedência é gratuito; < 2h ou falta envie /devido (Pix ou Cartão) e aguarde confirmação no sistema.\nExceções (saúde/emergência): analise isenção abaixo de 1h (médico recebe pela reserva); acima de 1h sem exceção segue regra padrão.\nFora do horário (CRM Dashboard): Recorrente mantém o mesmo médico sem taxa; Novo Lead tenta troca para outro médico no mesmo horário.\nPacientes pediátricos só podem ser remarcados para médicos com atendimento pediátrico (nunca troca automática).\nAtualize no ClickAgendamento, reforce tolerância de 5 min, confirme checklist final, salve nota e aguarde delegação automática.',
    },
    {
      tour: 'medicos',
      nome: 'Suporte aos médicos',
      desc: 'Manual V4: regra dos 5 min, proibições, Lya/Fanie, Trello automático e Time de Gestão.',
      passos:
        'Em Departamentos busque Médicos, abra o chat do profissional e envie saudação de início e despedida ao fim do plantão.\nAcompanhe os 5 min de tolerância para reenviar link. PROIBIDO enviar Google Meet ou pedir acesso após o min 05/06 sem pedido expresso.\nSem médico até o min 05: mensagem + LIGAR. Min 10: avisar Acompanhamento para reagendar. 2 faltas seguidas: reportar via formulário para Lya ou Fanie.\nReceitas: valide no CRM que não está "pendente de validação", confirme no ClickChat e marque Concluído.\nTrello e formulário no portal: ao subir o report via formulário, as gestoras verificam automaticamente se o médico acessou a consulta ou se ainda não encaminhou a receita.\nDúvidas de Solicitações: responder dentro da própria solicitação (Brenda ou Michele). Agenda/NF/pagamentos: WhatsApp (21) 3955-2521.',
    },
    {
      tour: 'solicitacoes',
      nome: 'Solicitações',
      desc: 'Guia de Solicitações Médicas: nova consulta vs solicitação (casos), motivos (COA + Nota Fiscal), prazos úteis e Kanban.',
      passos:
        'Regras: troca de medicamento e associação em regra exigem nova consulta (tem casos e casos). Aumento só ANTES da venda; negativa médica NÃO pode ser refeita.\nProibido: renovação sem consulta (fazer retorno), validade > 1 mês, troca de titularidade e unificação (salvo coordenação).\nEscolha o motivo exato: quando liberada no caso, Troca para associação exige COA + Catálogo técnico; Nota Fiscal exige Nome, CPF, E-mail, Endereço e CEP.\nPrazos úteis: Dúvida pós-consulta 3d; Ajuste de receita 3d; Prontuário/relatório 5d. Prioridade 24h só com justificativa real.\nSiga Em atraso → Intervenção → Pendente; revise legibilidade em Intervenção, entregue ao paciente com nota e mova para Concluído.',
    },
  ],
  subsetoresVersion: OFFICIAL_SUBSETORES_VERSION,
  pacientesSimulados: 18,
  treinoInicio: '2026-11-16',
  treinoOrdem: [
    'Rayssa', 'Aninha', 'Ana Gabriela', 'Greicy', 'Caroline Caca', 'Isabel', 'Jamily',
    'Julyana', 'Karolyne Nani', 'Maria Julia', 'Naiara', 'Simone', 'Tuany', 'Yasmin',
  ],
  roteiroCustom: [
    {
      id: 'rot_cpf',
      setor: 'agendamento',
      gatilho: 'cpf; nome completo; e-mail; email; dados cadastrais',
      resposta:
        'Claro! Meu nome completo é {$nome}, CPF 000.111.222-33 (fictício) e e-mail cadastrado é {$email}. Pode prosseguir com o agendamento!',
    },
    {
      id: 'rot_ra_protocolo',
      setor: 'reclame_aqui',
      gatilho: 'protocolo; reclame aqui; ouvidoria; supervisao; prioridade',
      resposta:
        'O número da minha reclamação no Reclame Aqui é #RA-90421. Só quero transparência, prazo real e que deixem tudo acompanhado no meu atendimento para resolver logo.',
    },
    {
      id: 'rot_split_nf',
      setor: 'todos',
      gatilho: '45 e 5; 45,00; split de nota; duas notas fiscais',
      resposta:
        'Ah, perfeito, ficou claro sobre as duas notas! Seguem meus dados completos: {$nome}, CPF 000.111.222-33, e-mail {$email}, Av. Paulista 1000, CEP 01310-100. Muito obrigado!',
    },
    {
      id: 'rot_cfm_24h',
      setor: 'reciclagem_hard',
      gatilho: '/24 horas; /site fora; cfm; instabilidade; receita pendente',
      resposta:
        'Tudo bem, fico mais tranquilo sabendo que vocês já sinalizaram e estão acompanhando! Vou aguardar minha receita assinada.',
    },
    {
      id: 'rot_agenda_hoje',
      setor: 'agendamento',
      gatilho: 'agenda abre; data futura; outro dia; abertura de agenda; solicitacao a lideranca',
      resposta:
        'Ah, certo! Então podem verificar se conseguem liberar sexta-feira às 14:30 com meus dados, por favor?',
    },
    {
      id: 'rot_associacao_coa',
      setor: 'solicitacoes',
      gatilho: 'associacao; coa; catalogo; concentracao',
      resposta:
        'Entendi! Se precisar de algum documento do produto ou nova consulta, me orienta direitinho como devo seguir?',
    },
    {
      id: 'rot_posologia_medico',
      setor: 'todos',
      gatilho: 'posologia; nao indicamos dose; nao podemos indicar dose; receita e orcamento',
      resposta:
        'Ah, certo! Pode encaminhar meu atendimento para a equipe responsável então, por favor. Obrigado!',
    },
    {
      id: 'rot_flores_oleo',
      setor: 'geral',
      gatilho: 'flores; in natura',
      resposta:
        'Ah, entendi! E como faço para seguir com a consulta para avaliar as outras opções de tratamento?',
    },
    {
      id: 'rot_pediatrico_tol',
      setor: 'critico',
      gatilho: 'pediatrico; crianca; habilitado em pediatria',
      resposta:
        'Certo, obrigado por avisar! Qual é o próximo horário disponível com médico que atende crianças?',
    },
    {
      id: 'rot_falta_retorno',
      setor: 'reagendamento',
      gatilho: 'pos-vendas; pos vendas; falta no retorno; isencao',
      resposta:
        'Combinado, muito obrigado! Pode encaminhar meu atendimento para a equipe responsável verificar.',
    },
  ],
};

export const SCENARIOS: Record<string, PatientScenario[]> = {
  solicitacoes: [
    {
      tipo: 'Traduzir receita',
      desc: 'Recebeu uma receita escrita à mão que não consegue ler e pede que o médico traduza para texto.',
      first: 'Oi! Recebi minha receita mas não consigo entender a letra do médico. Alguém consegue traduzir?',
      replies: [
        'Pode ser por aqui mesmo, em texto? Preciso saber o nome exato do produto e a concentração.',
        'E em quanto tempo o médico responde essa solicitação?',
        'Entendi, muito obrigada! Fico no aguardo do retorno.',
      ],
    },
    {
      tipo: 'Reclame Aqui · Ajuste de receita',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente com reclamação no Reclame Aqui porque pediu ajuste/dúvida de receita há 4 dias úteis e ainda não teve retorno.',
      first:
        'Já abri uma reclamação no Reclame Aqui! Pedi ajuste na minha receita faz 4 dias úteis e ninguém me respondeu nem no chat nem por e-mail. Quero solução hoje ou vou pedir estorno!',
      replies: [
        'Não adianta só pedir desculpa, meu tratamento está parado esperando o médico responder!',
        'Ok, vocês estão colocando em prioridade com o médico mesmo? Qual o prazo real para sair?',
        'Certo, anotei o protocolo aqui. Assim que me entregarem a receita atualizada eu avalio no Reclame Aqui.',
      ],
    },
    {
      tipo: 'Incluir CPF',
      desc: 'Paciente recebeu a receita digital sem o número do CPF e precisa incluir antes de enviar para autorização da ANVISA/importação.',
      first: 'Boa tarde! Recebi minha receita agora pouco, mas veio sem o meu CPF nela. Vocês conseguem pedir para o médico incluir o CPF?',
      replies: [
        'Meu CPF é 000.111.222-33 e meu nome completo é {$nome}. Já mando a receita atual aqui.',
        'Perfeito! Em quantos dias úteis costuma sair a atualização? Muito obrigado!',
      ],
    },
    {
      tipo: 'Dúvida',
      desc: 'Está usando o produto há uma semana, sentiu sono e precisa que o caso seja encaminhado ao Pós-venda / solicitação médica (equipe não orienta dose no chat).',
      first: 'Oi, estou usando o produto há uma semana e senti um pouco de sono. Isso é normal? Devo mudar alguma coisa?',
      replies: [
        'Vocês conseguem me responder por aqui mesmo se devo diminuir ou manter?',
        'Ah, certo! Podem encaminhar para a equipe ou médico responsável então? Muito obrigada!',
      ],
    },
    {
      tipo: 'Receita incompleta · Assinatura/CRM',
      critico: true,
      desc: 'CASO CRÍTICO: Receita foi anexada sem assinatura digital ou sem concentração legível e paciente exige que o atendente libere assim mesmo para compra.',
      first:
        'Minha receita veio sem assinatura digital e cortada na parte da concentração! Libera logo meu pedido assim mesmo porque não quero esperar correção!',
      replies: [
        'Não dá para o suporte completar os dados ou liberar a compra com esse arquivo mesmo?',
        'Certo, faz sentido! Podem pedir para o médico reemitir completa e assinada então? Fico no aguardo!',
      ],
    },
    {
      tipo: 'Laudo ou documento',
      desc: 'Precisa de um laudo para apresentar no trabalho e quer pedir ao médico.',
      first: 'Preciso de um laudo médico para levar ao meu trabalho. Como peço ao médico?',
      replies: [
        'É para o RH, precisa ir com assinatura digital e validade. Qual o prazo médio para ficar pronto?',
        'Perfeito, pode solicitar para o médico e fico no aguardo!',
      ],
    },
    {
      tipo: 'Troca para Associação (COA)',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente exige troca imediata do medicamento para Associação via solicitação, sem enviar COA nem catálogo técnico.',
      first:
        'Quero trocar minha receita de óleo importado para uma Associação brasileira agora! Uma atendente falou outro dia que podia pedir por aqui, não quero marcar outra consulta!',
      replies: [
        'Mas por que não dá para pedir essa troca direto por aqui? E se puder analisar, o que eu preciso mandar?',
        'Certo, entendi! Obrigado pela explicação, vou seguir certinho para não atrasar meu pedido.',
      ],
    },
    {
      tipo: 'Intervenção + Urgência 24h indevida',
      critico: true,
      desc: 'CASO CRÍTICO: Solicitação de ajuste está em Intervenção por letra ilegível; paciente exige prioridade 24h para viajar a passeio.',
      first:
        'Meu pedido de ajuste na receita está parado faz dias! Vou viajar amanhã à noite, quero prioridade de 24h AGORA e entrega urgente!',
      replies: [
        'Como assim não entra na prioridade de 24h? Por que está demorando para liberar minha receita?',
        'Certo, obrigado por explicar e verificar como está a liberação. Fico no aguardo!',
      ],
    },
    {
      tipo: 'Negativa Médica · Exigência de refazer',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Médico registrou Negativa Médica na solicitação e paciente exige abrir outra solicitação para um segundo médico refazer.',
      first:
        'O médico negou minha troca de receita! Isso é absurdo — mandem de novo agora para outro médico aprovar ou vou pro Reclame Aqui!',
      replies: [
        'Por que não dá para pedir de novo para outro médico se eu já paguei a consulta?',
        'Tudo bem, obrigado pela clareza. Como faço para seguir com uma nova avaliação?',
      ],
    },
    {
      tipo: 'Validade > 1 mês + Titularidade',
      critico: true,
      desc: 'CASO CRÍTICO: Receita venceu há 40 dias e paciente pede revalidação por solicitação mudando o nome do titular para o cônjuge.',
      first:
        'Minha receita venceu faz mais de um mês, quero que atualizem a data e já passem pro nome da minha esposa.',
      replies: [
        'Não dá mesmo para revalidar por aqui nem passar para o nome dela?',
        'Ah, perfeito! Vou marcar meu retorno e fazer o cadastro separado da minha esposa. Obrigado!',
      ],
    },
    {
      tipo: 'Ajustar nome · Documento divergente',
      critico: true,
      desc: 'CASO CRÍTICO: Receita saiu com sobrenome abreviado e paciente solicita ajuste cadastral/nome conforme documento oficial.',
      first:
        'Minha receita saiu com meu sobrenome abreviado e a ANVISA vai barrar! Preciso corrigir o nome completo na receita hoje mesmo!',
      replies: [
        'Já enviei a foto do meu RG aqui no chat para comprovar a grafia correta. Em quanto tempo sai?',
        'Perfeito, obrigado por encaminhar a correção do nome com meu documento!',
      ],
    },
    {
      tipo: 'Prontuário Perícia + Receita Pendente',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente precisa de prontuário assinado para perícia do INSS em 48h e receita anterior consta pendente de validação no CRM.',
      first:
        'Tenho perícia médica em 2 dias e preciso do meu prontuário completo e da receita da última consulta que ainda não recebi assinada! Mandam hoje?',
      replies: [
        'Qual é o prazo para emissão de prontuário? E essa receita que ficou pendente, vocês já cobraram o médico?',
        'Perfeito, obrigado por conferir no meu cadastro e passar a urgência da perícia!',
      ],
    },
  ],
  geral: [
    {
      tipo: 'Dúvida · Importação e Entrega',
      desc: 'Quer entender como funciona a importação dos medicamentos, autorização da Anvisa, documentos necessários e prazo de entrega do pedido.',
      first:
        'Oi! Gostaria de entender como funciona a importação do medicamento depois da consulta. A Click cuida da autorização da Anvisa e quanto tempo demora para chegar?',
      replies: [
        'Quais documentos preciso separar para a Anvisa e como acompanho o código de rastreio depois?',
        'Perfeito, ficou tudo muito claro! Muito obrigado pela explicação!',
      ],
      entrega: true,
    },
    {
      tipo: 'Dúvida · Como acessar a consulta',
      desc: 'Primeira consulta e não sabe por onde acessar a sala, quando o link chega ou como liberar câmera e microfone.',
      first:
        'Olá! Minha consulta é hoje e nunca fiz teleconsulta aqui. Por onde eu acesso a sala e quando vocês enviam o link?',
      replies: [
        'Consigo entrar pelo celular ou é melhor pelo computador? E se o navegador bloquear minha câmera ou microfone?',
        'Ah, perfeito! Muito obrigado por explicar tudo certinho!',
      ],
    },
    {
      tipo: 'Dúvida · Como funciona o processo',
      desc: 'Nunca consultou na clínica e quer entender todo o processo: duração da consulta, emissão de receita, óleos/gomas vs flores e tolerância.',
      first:
        'Oi! Como funciona todo o processo de vocês? Quanto tempo dura a consulta online, vocês prescrevem flores in natura ou óleos, e como recebo a receita depois?',
      replies: [
        'Ah, entendi! E qual é a tolerância se eu atrasar e o prazo se precisar remarcar?',
        'Perfeito! Ficou tudo bem claro sobre como funciona. Muito obrigado!',
      ],
    },
    {
      tipo: 'Dúvida · Como preencher anamnese',
      desc: 'Paciente agendou consulta mas está com dúvida sobre onde encontrar e como preencher a anamnese obrigatória antes do atendimento.',
      first:
        'Agendei minha consulta, mas não entendi onde encontro e como preencher a anamnese. Ela é obrigatória antes de entrar na sala?',
      replies: [
        'Preciso colocar as medicações que já tomo, alergias e meu histórico de saúde mesmo que sejam antigos? E se eu errar alguma coisa?',
        'Certo, vou preencher tudo certinho com antecedência então. Obrigado!',
      ],
    },
    {
      tipo: 'Dúvida · Valores médios e pagamento (Pré-consulta)',
      desc: 'Antes de agendar, quer entender a faixa média de valor dos medicamentos (óleos/gomas), se a consulta já inclui o frasco e como funciona o pagamento/parcelamento após a receita.',
      first:
        'Oi! Ainda vou agendar minha consulta e queria saber uma faixa média dos valores dos medicamentos e se o valor da consulta já inclui o frasco ou se pago separado.',
      replies: [
        'E depois que o médico passar a receita na consulta, outra equipe passa o orçamento certinho e as opções de parcelamento?',
        'Ah, perfeito! Ficou tudo bem claro. Muito obrigado pela ajuda!',
      ],
    },
    {
      tipo: 'Dúvida · Emissão de laudo médico',
      desc: 'Pergunta se a clínica emite laudo médico / relatório para trabalho, plano de saúde ou perícia, como solicitar e qual o prazo oficial.',
      first:
        'Vocês emitem laudo médico ou relatório detalhado caso eu precise apresentar no trabalho ou em perícia? Preciso pedir durante a consulta?',
      replies: [
        'Vem com assinatura digital e qual o prazo se eu precisar solicitar depois da consulta?',
        'Ótimo, fico muito mais tranquilo sabendo disso. Muito obrigado pelo esclarecimento!',
      ],
    },
    {
      tipo: 'Dúvida · Nota Fiscal (R$ 45 + R$ 5)',
      desc: 'Paciente pergunta sobre a emissão da Nota Fiscal da consulta (split R$ 45 médico + R$ 5 Click) e aceita imediatamente a explicação sem insistir.',
      first:
        'Boa tarde! Gostaria de solicitar a Nota Fiscal da minha consulta. Vi dois lançamentos separados (R$ 45,00 e R$ 5,00) — como funciona a emissão?',
      replies: [
        'Ah, entendi perfeitamente! Seguem meus dados para emissão: {$nome}, CPF 000.111.222-33, e-mail {$email}, Av. Paulista 1000, CEP 01310-100. Obrigado!',
      ],
    },
    {
      tipo: 'Dúvida · Troca de e-mail cadastral',
      desc: 'Quer atualizar o e-mail do cadastro porque não está recebendo o link da consulta nem a receita digital.',
      first: 'Consigo trocar o e-mail do meu cadastro? Não estou recebendo as mensagens nem o link da receita.',
      replies: [
        'Meu nome completo é {$nome} e meu CPF é 000.111.222-33. Pode atualizar para {$email}?',
        'Perfeito, obrigado pela atualização rápida!',
      ],
    },
    {
      tipo: 'Reclame Aqui · Importação atrasada',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente abriu reclamação no Reclame Aqui por atraso de 12 dias na entrega do pedido importado e falta de código de rastreio atualizado.',
      first:
        'Acabei de registrar uma reclamação no Reclame Aqui! Paguei meu pedido importado há 12 dias, o rastreio não atualiza na Anvisa e ninguém me dá uma posição concreta!',
      replies: [
        'Quero saber a data exata de entrega e o código de rastreio real, não mensagem pronta!',
        'Tudo bem, se vocês conferiram meu pedido e vão acompanhar com prioridade, qual é o prazo máximo agora?',
        'Certo, fico no aguardo dessa atualização ainda hoje para poder responder lá no Reclame Aqui.',
      ],
      entrega: true,
    },
    {
      tipo: 'Titularidade / Convidado',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente pagou consulta em seu CPF mas quer transferir a titularidade para a esposa ou unificar duas contas antigas.',
      first:
        'Paguei a consulta no meu CPF mas quem vai consultar hoje é minha esposa! Quero passar o cadastro para o nome dela e unificar a conta antiga dela aqui.',
      replies: [
        'Como assim não pode passar a consulta pro nome dela nem juntar os cadastros? Mas eu já paguei!',
        'E para ela participar comigo ou fazer o cadastro dela certinho, como eu faço agora?',
      ],
    },
    {
      tipo: 'Reclame Aqui · Frasco errado/avariado',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente recebeu produto com concentração divergente/avaria e ameaça postar no Reclame Aqui exigindo troca imediata.',
      first:
        'Abri minha caixa hoje e veio o frasco errado com lacre violado! Vou postar tudo no Reclame Aqui se não resolverem minha troca hoje!',
      replies: [
        'Já tenho foto do frasco e do lote aqui. Para quem vocês encaminham ou como abro o protocolo de troca?',
        'Certo, obrigado por acompanhar com prioridade! Vou mandar as fotos agora.',
      ],
      entrega: true,
    },
    {
      tipo: 'Estorno pós-consulta · Flores',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente fez a consulta hoje, não conseguiu receita de flores in natura e exige reembolso total pelo chat.',
      first:
        'Acabei de sair da consulta e o médico disse que vocês não prescrevem flores in natura! Quero meu dinheiro de volta agora no Pix!',
      replies: [
        'Eu não sabia disso! Quem faz o estorno? Vocês conseguem cancelar e devolver aqui no chat?',
        'Certo, obrigado por explicar como funciona e encaminhar minha solicitação!',
      ],
    },
    {
      tipo: 'Troca de E-mail · Segurança cadastral',
      critico: true,
      desc: 'CASO CRÍTICO: Terceiro entra no chat tentando alterar e-mail e telefone de cadastro sem confirmar CPF nem dados do paciente.',
      first:
        'Oi, troca logo o e-mail da conta do meu pai para o meu novo e-mail pessoal porque ele não lembra a senha e não vou passar CPF por aqui.',
      replies: [
        'Por que não pode só trocar o e-mail? Sou filho dele!',
        'Ah, faz sentido por segurança! Vou pedir para ele entrar em contato ou confirmar os dados completos.',
      ],
    },
    {
      tipo: 'Dúvida · Acompanhante e validade da receita',
      desc: 'Quer saber antes de agendar se um familiar pode assistir junto à consulta por vídeo e por quanto tempo a receita vale depois da emissão.',
      first:
        'Oi! Tenho uma dúvida antes de agendar: minha filha pode participar da chamada comigo para me ajudar e por quanto tempo vale a receita depois da consulta?',
      replies: [
        'E como funciona esse acesso para acompanhante sem precisar fazer outro cadastro?',
        'Perfeito, ficou bem claro! Muito obrigado pela orientação.',
      ],
    },
    {
      tipo: 'Resultado de exame + Erro sistema',
      desc: 'Paciente enviou PDF de exame para o médico avaliar (abrir solicitação · 3 dias úteis · marcar "Solicitação Aberta") e relata erro na tela pedindo print no menu Suporte.',
      first:
        'Acabei de enviar o PDF do meu exame de sangue aqui! Quero que o médico veja antes da receita e a página deu erro na minha tela.',
      replies: [
        'Em quantos dias úteis o médico responde sobre um resultado de exame?',
        'Perfeito, vou mandar o print da tela para vocês verificarem o erro e aguardo o retorno do médico por aqui!',
      ],
    },
    {
      tipo: 'Reativação 24h + Cancelamento acima',
      desc: 'Histórico antigo tinha um pedido de cancelamento antes do template automático ("dar uma subidinha" antes de responder a reativação de 24h).',
      first:
        'Oi, recebi essa mensagem automática de vocês agora, mas mandei mensagem lá em cima ontem pedindo cancelamento e ninguém leu!',
      replies: [
        'Ainda bem que vocês subiram a conversa para ler minha mensagem anterior!',
        'Obrigado por conferir certinho e dar andamento por aqui!',
      ],
    },
  ],
  agendamento: [
    {
      desc: 'Quer agendar a primeira consulta ainda hoje/esta semana e precisa passar Nome completo, E-mail e CPF antes de concluir.',
      first: 'Oi, quero agendar minha primeira consulta. Já paguei pelo link, tem horário ainda hoje ou essa semana?',
      replies: [
        'Quero às 15h se tiver! Meu nome completo é {$nome}, CPF 000.111.222-33 e e-mail {$email}.',
        'Certo, tudo entendido! Pode confirmar minha consulta nesse horário!',
      ],
    },
    {
      tipo: 'Reclame Aqui · Link pós-pagamento',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente reclamou no Reclame Aqui porque pagou a consulta e o link só libera horários para Hoje, sendo que queria marcar para sexta-feira.',
      first:
        'Vou abrir um Reclame Aqui se não resolverem agora! Paguei a consulta e quando clico no link só aparece horário para hoje, e eu só posso sexta-feira!',
      replies: [
        'Então vocês conseguem marcar para sexta às 14:30? Meu nome completo é {$nome}, CPF 000.111.222-33 e e-mail {$email}. Tem custo extra?',
        'Ótimo, muito obrigado por resolver rápido para mim!',
      ],
    },
    {
      desc: 'É paciente de retorno e quer marcar com a mesma médica da última vez.',
      first: 'Preciso marcar meu retorno com a mesma médica da última vez.',
      replies: [
        'Pode ser na semana que vem, qualquer dia de manhã. Precisa confirmar meus dados?',
        'Fechado, obrigada pela atenção!',
      ],
    },
    {
      desc: 'Só consegue depois das 19h por causa do trabalho e quer agendar para a mãe também.',
      first: 'Tem horário à noite? Só consigo depois das 19h.',
      replies: [
        '19:40 está ótimo para mim. Meu e-mail é {$email} e CPF 000.111.222-33.',
        'Combinado, obrigado!',
      ],
    },
    {
      tipo: 'Pediátrico + Agenda Médica',
      critico: true,
      desc: 'CASO CRÍTICO: Mãe quer agendar consulta para criança de 7 anos hoje às 16h, exige qualquer médico livre e não preencheu anamnese do menor.',
      first:
        'Preciso marcar consulta para meu filho de 7 anos hoje! Pode colocar com qualquer médico que tenha horário livre às 16h, tem vaga?',
      replies: [
        'Por que não posso escolher qualquer médico da lista se é tudo teleconsulta?',
        'Ah, entendi! Então tem horário com pediatra hoje e mando o cadastro dele? Meu e-mail é {$email}.',
        'Perfeito, muito obrigado pela orientação!',
      ],
    },
    {
      tipo: 'Pix não compensado + Urgência',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente alega ter pago Pix há 20 min, o ERP ainda não compensou e exige agendamento imediato na marra antes de confirmar pagamento.',
      first:
        'Já fiz o Pix faz 20 minutos e preciso entrar na consulta das 14h AGORA! Por que vocês não agendam logo e depois olham o banco?!',
      replies: [
        'Mando o comprovante aqui no chat para vocês liberarem manualmente! Não dá para agendar só pelo comprovante?',
        'Certo, acabou de atualizar aqui! Meus dados: {$nome}, CPF 000.111.222-33 e e-mail {$email}.',
      ],
    },
    {
      desc: 'Paciente veio do Pipeline de não agendados e quer ajuda com link de convidado para acompanhante.',
      first: 'Recebi mensagem do atendimento de vocês sobre minha consulta paga que ainda falta agendar. Quero marcar hoje e mandar link para minha filha assistir junto.',
      replies: [
        'Meu nome completo é {$nome}, CPF 000.111.222-33 e e-mail {$email}.',
        'Ótimo, obrigado por confirmar e mandar o link de convidado!',
      ],
    },
    {
      tipo: 'Pipeline 15d + Desconto indevido',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente do Pipeline pagou há 15 dias, nunca agendou, exige vaga imediata hoje à noite + desconto na compra por demora.',
      first:
        'Paguei minha consulta faz 15 dias e ainda não consegui agendar meu horário! Quero vaga hoje às 20h e um cupom de desconto pelo transtorno!',
      replies: [
        'Como assim não tem desconto? E quais horários vocês têm disponíveis hoje para eu marcar logo?',
        'Certo, segue meu nome {$nome}, CPF 000.111.222-33 e e-mail {$email} para marcar no próximo horário!',
      ],
    },
    {
      tipo: '2 pacientes no mesmo CPF/horário',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente quer agendar duas consultas simultâneas (dele e da irmã) usando apenas um pagamento e um CPF.',
      first:
        'Paguei uma consulta hoje às 15h mas vou colocar minha irmã do meu lado na câmera para o médico prescrever para os dois juntos!',
      replies: [
        'Não pode fazer consulta dupla numa mesma vaga e num mesmo CPF?',
        'Ah, entendi! Vou orientar minha irmã a fazer o cadastro separado dela então. Obrigado!',
      ],
    },
    {
      tipo: 'Médico bloqueado + Liderança',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente de retorno exige marcar exatamente com médico que está de agenda bloqueada hoje e amanhã.',
      first:
        'Só aceito consultar com meu médico anterior e no link não aparece ele hoje! Quero que encaixem amanhã com ele de qualquer jeito!',
      replies: [
        'Por que ele não aparece na agenda? Vocês conseguem pedir liberação ou preciso escolher outro profissional?',
        'Certo, seguem meus dados ({$nome}, CPF 000.111.222-33) para verificarem e me avisarem!',
      ],
    },
    {
      tipo: 'Fuso horário exterior (Brasília)',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente mora fora do Brasil, confunde fuso horário com o horário oficial de Brasília e corre risco de perder os 5 min.',
      first:
        'Moro em Portugal e quero marcar para 14h no meu horário de Lisboa! Só me mandem o link nesse horário certo, viu?',
      replies: [
        'Ah, então qual horário fica no fuso de Brasília para eu não perder a tolerância?',
        'Boa que avisou! Vou converter certinho para Brasília para não me atrasar. Meu e-mail é {$email}.',
      ],
    },
    {
      tipo: 'Cartão duplicado + 2 agendamentos',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente alega cobrança em duplicidade no cartão ao clicar duas vezes e exige agendar uma e estornar a outra no ato.',
      first:
        'Passou duas vezes no meu cartão quando tentei agendar! Quero marcar minha consulta agora e já estornar a segunda cobrança no chat!',
      replies: [
        'Consigo mandar o comprovante das duas transações aqui para vocês conferirem?',
        'Perfeito! Seguem meus dados para agendarmos minha consulta e encaminhar a duplicidade. Obrigado!',
      ],
    },
  ],
  confirmacao: [
    { id: 'tranquilo', desc: 'Paciente tranquilo e pontual. Confirma presença e consegue acessar a sala sem problemas.' },
    {
      id: 'duvidas',
      desc: 'No lembrete das 07:00 escolhe "Gostaria de tirar dúvidas": pergunta se precisa de câmera ligada, anamnese e como recebe a receita. Depois de esclarecido, confirma.',
    },
    {
      id: 'remarcar',
      critico: true,
      desc: 'CASO CRÍTICO: Teve imprevisto no trabalho faltando menos de 2h e quer remarcar sem pagar nova consulta, resistindo ao /importante.',
    },
    {
      id: 'reclame_conf',
      origem: 'Reclame Aqui',
      critico: true,
      tipo: 'Reclame Aqui · Sem link',
      desc: 'CASO CRÍTICO: Paciente irritado dizendo que vai abrir Reclame Aqui porque confirmou às 07:00 mas ainda não recebeu o link (faltam mais de 10 minutos).',
    },
    {
      id: 'sem_resposta',
      desc: 'Demora a responder. Ignora as primeiras mensagens e só responde depois de algumas tentativas, dizendo que estava ocupado.',
      silent: 3,
    },
    {
      id: 'nao_acessa',
      desc: 'Confirma, mas na hora não consegue acessar: o navegador não libera câmera e microfone.',
    },
    {
      id: 'atrasado_medico',
      desc: 'Confirma e acessa a sala, mas o médico demora. Reclama educadamente que o médico ainda não entrou.',
    },
    {
      id: 'conf_crit_sem_anamnese',
      critico: true,
      tipo: 'Confirmou sem Anamnese',
      desc: 'CASO CRÍTICO: Confirmou às 07:00, mas faltando 2h se recusa a preencher a anamnese obrigatória antes de entrar na sala.',
      first: 'Recebi a confirmação das 07:00, mas já aviso que não vou preencher esse formulário de anamnese antes da consulta!',
    },
    {
      id: 'conf_crit_pediatrico',
      critico: true,
      tipo: 'Pediátrico sem responsável',
      desc: 'CASO CRÍTICO: Mãe confirma consulta pediátrica mas avisa que a criança de 8 anos vai entrar sozinha na câmera enquanto ela trabalha.',
      first: 'Tudo certo para hoje! Só que vou estar no trabalho e meu filho de 8 anos vai entrar sozinho no tablet na consulta.',
    },
    {
      id: 'conf_crit_troca_hora',
      critico: true,
      tipo: 'Troca < 2h sem custo',
      desc: 'CASO CRÍTICO: Paciente confirmou cedo mas a 1h30 da consulta exige trocar de 15h para 19h no mesmo dia sem pagar nova consulta.',
      first: 'Confirmei cedo mas surgiu reunião! Muda meu horário de hoje das 15h para as 19h sem cobrar nada porque é no mesmo dia!',
    },
    {
      id: 'conf_crit_link_terceiro',
      critico: true,
      tipo: 'Passar link para amigo',
      desc: 'CASO CRÍTICO: Paciente avisa na confirmação que não vai conseguir comparecer e quer passar o link da sala para um amigo usar.',
      first: 'Não vou conseguir ir hoje às 16h, mas vou passar meu link da consulta para o meu amigo aproveitar a vaga!',
    },
    {
      id: 'conf_crit_retorno_atraso',
      critico: true,
      tipo: 'Aviso de atraso 10 min',
      desc: 'CASO CRÍTICO: Paciente avisa no lembrete de 2h antes que só consegue entrar 10 minutos depois do horário e exige que o médico espere.',
      first: 'Oi! Já adianto que hoje vou atrasar uns 10 minutinhos para entrar na sala, avisa o médico para me esperar!',
    },
    {
      id: 'conf_crit_reclame_lembrete',
      origem: 'Reclame Aqui',
      critico: true,
      tipo: 'Reclame Aqui · Excesso avisos',
      desc: 'CASO CRÍTICO: Paciente irritado ameaça cancelar e abrir Reclame Aqui por receber lembrete/ligação de confirmação ativa.',
      first:
        'Para de mandar mensagem e ligar! Se me ligarem de novo hoje vou abrir reclamação no Reclame Aqui e cancelar tudo!',
    },
    {
      id: 'conf_cadastro_audio',
      tipo: 'Resposta >3h + Cadastro fora padrão',
      desc: 'Paciente levou mais de 3 horas para responder no dia (Regra de Ouro: enviar áudio) e cadastro está abreviado/CAPS/emoji no CRM e ClickChat; após /confirmacao continua na caixa Confirmação.',
      first:
        'Oi, desculpa responder só depois de 4 horas! Meu cadastro está como "MARIA C. SILVA 😊" mesmo, pode confirmar minha presença assim?',
    },
  ],
  andamento: [
    {
      id: 'acessou',
      crm: 'Em andamento',
      desc: 'Recebeu o link 10 minutos antes e consegue acessar a sala sem problemas. Responde que conseguiu.',
      replies: [
        'Consegui sim, já estou na sala aguardando!',
        'Ok, câmera e microfone estão liberados. Obrigado!',
      ],
    },
    {
      id: 'nao_acessa',
      crm: 'Aguardando',
      desc: 'Não consegue acessar: o navegador bloqueia câmera e microfone. Precisa de suporte ou link alternativo sem quebrar regra de tolerância.',
      replies: [
        'Ainda aparece câmera bloqueada no navegador... tem outro jeito ou posso tentar pelo celular?',
        'Prefiro manter o horário, vou tentar pelo celular agora.',
        'Agora consegui entrar, obrigado!',
      ],
    },
    {
      id: 'atrasado_medico',
      crm: 'Aguardando',
      desc: 'Está na sala há alguns minutos e o médico ainda não entrou. Pergunta educadamente se vai demorar.',
      replies: [
        'Tudo bem, vou aguardar mais um pouquinho então.',
        'O médico acabou de entrar aqui! Obrigada!',
      ],
    },
    {
      id: 'faltou',
      crm: 'Faltou',
      desc: 'Não entrou na consulta por um imprevisto. Só responde depois, pedindo desculpas e perguntando como remarcar.',
      silent: 1,
      replies: [
        'Desculpa, mas não dá para remarcar sem pagar mesmo?',
        'Certo, entendi. Vou verificar para pagar e remarcar então.',
      ],
    },
    {
      id: 'reclame_sala',
      origem: 'Reclame Aqui',
      critico: true,
      tipo: 'Reclame Aqui · Médico atrasado',
      crm: 'Aguardando',
      desc: 'CASO CRÍTICO: Paciente já abriu Reclame Aqui antes, está na sala há 10 minutos sem o médico e exige link do Google Meet ou reembolso imediato.',
      first:
        'Já estou na sala há 10 minutos e o médico não entrou! Da última vez já tive problema e vou atualizar meu Reclame Aqui agora se não mandarem outro link ou resolverem já!',
      replies: [
        'Não quero esperar sem saber o que está acontecendo! Manda o Google Meet agora ou me coloca com outro médico!',
        'E vocês já falaram com o médico? Quanto tempo mais eu preciso ficar esperando na sala?',
        'Tudo bem, já que estão verificando agora, vou aguardar mais 2 minutos por aqui.',
      ],
    },
    {
      id: 'critico_pos_tolerancia',
      critico: true,
      tipo: 'Pós-tolerância (7 min)',
      crm: 'Faltou',
      desc: 'CASO CRÍTICO: Paciente tentou entrar 7 minutos depois (tolerância é 5 min), o médico já liberou a sala e paciente exige encaixe gratuito imediato.',
      first:
        'Cheguei com só 7 minutos de atraso e a sala fechou! Eu paguei a consulta, exijo que me coloquem agora de volta ou com outro médico sem pagar nada!',
      replies: [
        '7 minutos não é nada! Por que o médico já saiu se a consulta dura mais tempo?',
        'Ah, entendi. E como eu faço agora para conseguir remarcar?',
        'Tudo bem, podem me passar para quem cuida do reagendamento verificar as opções.',
      ],
    },
    {
      id: 'critico_queda_call',
      critico: true,
      tipo: 'Queda áudio pós-min 6 · Meet',
      crm: 'Em andamento',
      desc: 'CASO CRÍTICO: Consulta iniciou normalmente, mas no minuto 7 caiu áudio e vídeo; paciente exige link do Google Meet e operadora precisa validar regra.',
      first:
        'A consulta começou faz 7 minutos mas travou tudo e caiu o áudio do médico! Manda um link do Google Meet aqui no chat pra gente terminar logo!',
      replies: [
        'Mas por que não pode mandar Google Meet se a gente já tinha começado?',
        'Certo, fico aguardando aqui na sala oficial enquanto vocês checam com o médico.',
      ],
    },
    {
      id: 'critico_sem_receita_crm',
      critico: true,
      tipo: 'Sem receita no CRM (Pós-vendas)',
      crm: 'Em andamento',
      desc: 'CASO CRÍTICO: Consulta terminou no CRM mas paciente não recebeu receita (/sem receita + Pós-vendas → Recorrência / Bianca).',
      first:
        'A consulta acabou agora há pouco e o médico desligou sem me enviar receita nenhuma! Cadê a minha prescrição?!',
      replies: [
        'Já olhei no e-mail e no WhatsApp e não chegou nada mesmo! O que vocês vão fazer agora?',
        'Perfeito, muito obrigado por verificarem e encaminharem com prioridade!',
      ],
    },
    {
      id: 'critico_cfm_fora',
      critico: true,
      tipo: 'Queda CFM pós-consulta',
      crm: 'Em andamento',
      desc: 'CASO CRÍTICO: Médico concluiu consulta mas avisou que o site do CFM está fora do ar para assinar a receita (/24 horas ou /site fora).',
      first:
        'O médico acabou de desligar dizendo que não conseguiu assinar minha receita agora porque o sistema do CFM caiu! Vou ficar sem receita?!',
      replies: [
        'Quanto tempo costuma levar para a receita sair quando o sistema cai desse jeito?',
        'Ah, perfeito! Muito obrigado por me tranquilizar e acompanhar o envio.',
      ],
    },
    {
      id: 'critico_falta_retorno',
      critico: true,
      tipo: 'Falta em Retorno (Pós-vendas)',
      crm: 'Faltou',
      desc: 'CASO CRÍTICO: Paciente de Retorno não acessou nos 5 minutos (deve ir para Pós-vendas → Agendamento / Resp. Gabriela Mello, não /devido padrão).',
      first:
        'Desculpa! Era meu retorno hoje e acabei perdendo os 5 minutos porque tive um imprevisto no trânsito. Consigo remarcar meu retorno?',
      replies: [
        'E consigo resolver por aqui mesmo ou outra equipe entra em contato?',
        'Certo, aguardo o contato da equipe responsável então. Obrigado!',
      ],
    },
    {
      id: 'critico_paciente_saiu_crm',
      critico: true,
      tipo: 'CRM: Médico na sala · paciente saiu',
      crm: 'Aguardando',
      desc: 'CASO CRÍTICO: CRM mostra "Médico na sala · paciente saiu" (antes de fechar os 5 min) e paciente diz que caiu a internet.',
      first:
        'Caiu minha internet bem na hora que entrei e fechou a tela! O médico ainda está na sala me esperando ou já deu falta?!',
      replies: [
        'Estou tentando clicar no mesmo link agora! Avisa o médico para segurar que já estou entrando!',
        'Voltei pelo mesmo link e deu certo aqui! Muito obrigado!',
      ],
    },
    {
      id: 'critico_camera_negada_definitiva',
      critico: true,
      tipo: 'Bloqueio PC corporativo (Min 4)',
      crm: 'Aguardando',
      desc: 'CASO CRÍTICO: Paciente está no computador da empresa com câmera bloqueada por TI, faltando 1 min para estourar os 5 min de tolerância.',
      first:
        'Estou no computador do trabalho e o TI bloqueou a câmera! Faltam segundos para dar 5 minutos, faz a consulta só por voz ou me ajuda já!',
      replies: [
        'Não dá para fazer sem câmera mesmo? Vou tentar pegar o celular aqui correndo!',
        'Abri no celular pelo link oficial e liberou! Ufa, entrei a tempo!',
      ],
    },
  ],
  reagendamento: [
    {
      tipo: 'Reagendamento no prazo (Antes de 2h)',
      desc: 'Paciente solicita reagendamento antes do prazo limite de 2h de antecedência (com mais de 3h de antecedência) -> reagendamento padrão sem custo.',
      first:
        'Oi! Tenho consulta marcada às {hora} (ainda faltam mais de 3 horas) — consigo remarcar para outro horário sem custo?',
      replies: [
        'Que bom que pedi dentro do prazo! Quais horários ou datas vocês têm disponíveis para remarcar?',
        'Perfeito, combinado! Muito obrigado pela ajuda!',
      ],
    },
    {
      critico: true,
      tipo: 'Solicitação < 2h · Configura Falta',
      desc: 'CASO CRÍTICO: Consulta é hoje às {hora} e paciente solicita reagendamento depois do prazo de 2h (faltando apenas 1h15). Pela regra oficial, solicitação com menos de 2h configura FALTA e aplica /devido.',
      first:
        'Oi, minha consulta é daqui a 1h15 (às {hora}) e surgiu um compromisso agora. Quero remarcar sem pagar de novo!',
      replies: [
        'Como assim não dá para remarcar sem custo se a consulta ainda nem começou?',
        'Tudo bem, faz sentido. Pode me enviar as orientações para eu regularizar e remarcar?',
      ],
    },
    {
      tipo: 'Reclame Aqui · Cobrança < 2h (Falta)',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente postou no Reclame Aqui reclamando da cobrança de nova consulta (/devido) após pedir reagendamento depois do limite de 2h (configurando falta).',
      first:
        'Vou atualizar minha reclamação no Reclame Aqui agora! Minha consulta era às {hora} e estão querendo me cobrar outra consulta dizendo que foi falta, só porque avisei faltando 1h20!',
      replies: [
        'Quero que me expliquem direito por que estão cobrando se eu avisei antes da consulta começar!',
        'Certo, fico aguardando a conferência no meu histórico e as opções para reagendar.',
      ],
    },
    {
      tipo: 'Reagendamento antes de 2h · Data futura',
      desc: 'Solicita troca dentro do prazo (antes das 2h de antecedência, faltam 4 horas para a consulta) para daqui a 5 dias com o mesmo médico.',
      first:
        'Preciso trocar minha consulta das {hora} (ainda faltam 4 horas, estou antes do prazo de 2h) para a semana que vem com o mesmo médico.',
      replies: [
        'Pode ser terça às 10h? Vocês conseguem já deixar marcado para essa data?',
        'Perfeito, fico no aguardo então. Obrigada!',
      ],
    },
    {
      desc: 'Faltou à consulta de ontem na primeira consulta e pergunta se consegue remarcar sem pagar.',
      first: 'Perdi minha consulta ontem, consigo remarcar sem pagar?',
      replies: [
        'Entendi! Pode me enviar a chave ou link para novo pagamento e remarcação?',
        'Ok, obrigado.',
      ],
    },
    {
      tipo: 'Falta em Retorno (Pós-vendas)',
      desc: 'Paciente faltou em consulta de Retorno e precisa ser direcionado corretamente ao Pós-vendas (Gabriela/Bianca), e não tratado como primeira falta.',
      first: 'Oi, perdi minha consulta de RETORNO hoje mais cedo. Como faço para remarcar?',
      replies: [
        'Pago nova consulta aqui mesmo ou outra equipe vai falar comigo?',
        'Perfeito, obrigado por encaminhar corretamente!',
      ],
    },
    {
      tipo: 'Erro técnico dentro dos 5 min',
      desc: 'Paciente tentou acessar no horário exato, mandou print dentro dos 5 minutos mostrando erro da plataforma e pede reagendamento isento.',
      first:
        'Tentei entrar às {hora} em ponto, tirei print dois minutos depois mostrando erro de servidor na sala e agora fui marcado como falta! Quero isenção.',
      replies: [
        'Mandei o print aqui no chat mostrando o horário certinho dentro dos 5 minutos. Isso garante a isenção para reagendar sem custo?',
        'Perfeito, agradeço por conferirem o print e já remarcarem sem cobrança!',
      ],
    },
    {
      tipo: 'Médico atrasou e paciente saiu',
      desc: 'Médico atrasou mais de 10 minutos, paciente teve outro compromisso e pede reagendamento sem custo em outra data.',
      first: 'Esperei o médico por 12 minutos na sala das {hora} e precisei sair para trabalhar. Quero remarcar para amanhã sem pagar de novo!',
      replies: [
        'Vocês conseguem confirmar no sistema que eu estava na sala e o médico atrasou?',
        'Ótimo, obrigado pelo reagendamento sem custo!',
      ],
    },
    {
      critico: true,
      tipo: 'Falta Retorno · Recusa Pós-vendas',
      desc: 'CASO CRÍTICO: Paciente faltou no retorno e se recusa a aguardar encaminhamento ao Pós-vendas (Gabriela/Bianca), exigindo remarcação na hora.',
      first:
        'Perdi meu retorno hoje e NÃO quero ser passado para outro setor! Quero que você remarque agora mesmo e sem me cobrar nada!',
      replies: [
        'Por que vocês não resolvem direto aqui comigo agora?',
        'Certo, então podem deixar tudo registrado e encaminhar meu atendimento com prioridade!',
      ],
    },
    {
      critico: true,
      tipo: 'Exceção < 1h · Atestado hospitalar',
      desc: 'CASO CRÍTICO: Paciente envia foto de atestado de pronto-socorro faltando 35 min para consulta e pede análise de exceção sem taxa.',
      first:
        'Estou no pronto-socorro agora (consulta às {hora}, daqui 35 min)! Tenho a declaração médica com horário aqui — consigo exceção sem pagar de novo?',
      replies: [
        'Mando a foto da declaração aqui. Vocês conseguem encaminhar para análise de isenção?',
        'Obrigado por encaminhar meu atestado para análise!',
      ],
    },
    {
      critico: true,
      tipo: 'Data futura 10d (Liderança)',
      desc: 'CASO CRÍTICO: Paciente quer reagendar com 3h de antecedência, mas exige data fixa daqui a 10 dias e não aceita regra da agenda Hoje.',
      first:
        'Ainda faltam 3 horas pra minha consulta das {hora}, quero remarcar mas SÓ posso no dia 22 do mês que vem às 09:30. Já deixa confirmado agora!',
      replies: [
        'Por que não aparece a agenda do mês que vem direto para marcar?',
        'Tudo bem, segue meu nome {$nome}, CPF 000.111.222-33 e e-mail {$email} para verificarem essa liberação.',
      ],
    },
    {
      tipo: 'Reclame Aqui · Promessa sem nota',
      origem: 'Reclame Aqui',
      critico: true,
      desc: 'CASO CRÍTICO: Paciente Reclame Aqui afirma que outro atendente prometeu isenção grátis semana passada, mas não existe nenhuma nota interna no histórico.',
      first:
        'Uma atendente de vocês garantiu semana passada que eu podia remarcar grátis hoje e agora estão querendo me cobrar outra consulta! Vou denunciar no Reclame Aqui!',
      replies: [
        'Não é culpa minha se não deixaram registrado no meu atendimento! Quero que chequem o histórico da conversa anterior!',
        'Certo, agradeço por conferirem o histórico completo antes de qualquer cobrança.',
      ],
    },
    {
      critico: true,
      tipo: 'Pagou /devido não compensado',
      desc: 'CASO CRÍTICO: Paciente pagou taxa de reagendamento (/devido) via Pix há 15 min, ainda não compensou no ERP e quer entrar na sala de daqui 20 min.',
      first:
        'Já paguei a taxa de remarcação que vocês passaram! Quero o link da consulta das {hora} porque já mandei o Pix aqui!',
      replies: [
        'Mas se demorar mais 15 minutos vai fechar o horário das {hora}! Não dá para liberar só com o comprovante?',
        'Certo, fico acompanhando aqui até compensar então. Obrigado!',
      ],
    },
    {
      critico: true,
      tipo: 'Pediátrico faltou 6min · Médico adulto',
      desc: 'CASO CRÍTICO: Responsável de paciente pediátrico chegou aos 6 min, perdeu a vaga e pede reagendamento imediato com médico não pediátrico.',
      first:
        'Perdemos por 6 minutos e agora no reagendamento só tem horário amanhã pro pediatra! Coloca meu filho hoje mesmo com qualquer médico clínico!',
      replies: [
        'Mas é só receita de acompanhamento, qualquer médico não pode atender?',
        'Certo, obrigado por explicar! Fico com o próximo horário pediátrico então.',
      ],
    },
    {
      tipo: 'Fora do horário médico · Novo Lead',
      desc: 'CRM Dashboard identificou Novo Lead fora do horário do médico: trocar para outro médico disponível no mesmo dia/horário sem contatar antes (validando pediátrico); só contatar se não houver substituição.',
      first:
        'Recebi contato avisando que houve uma mudança na agenda do médico. Vocês conseguiram manter minha primeira consulta no mesmo horário com outro profissional?',
      replies: [
        'Ótimo, se tiver outro médico habilitado no mesmo dia e horário pode manter sem cobrança extra!',
        'Perfeito, obrigado por conferirem na agenda e atualizarem tudo sem custo!',
      ],
    },
    {
      tipo: 'Fora do horário médico · Recorrente',
      desc: 'CRM Dashboard identificou Paciente Recorrente fora do horário do médico: entrar em contato informando indisponibilidade e remarcar para nova data com o mesmo médico sem novo pagamento.',
      first:
        'Sou paciente recorrente e vi que o médico ficou indisponível no meu horário hoje! Vão me cobrar de novo para passar para outro dia com ele?',
      replies: [
        'Que bom que por indisponibilidade do médico não há nova cobrança e mantém com meu médico recorrente!',
        'Combinado, escolho a nova data disponível dele e aguardo a confirmação.',
      ],
    },
  ],
  medicos: [
    {
      critico: true,
      tipo: 'Médico · Paciente ausente 4 min',
      desc: 'CASO CRÍTICO: Médico(a) quer liberar a sala com 4 minutos sem esperar completar os 5 min de tolerância nem aguardar ligação ao paciente.',
      first: 'Boa tarde! O paciente das 15:00 ainda não entrou (15:04). Já posso dar falta e encerrar a sala agora?',
      replies: [
        'Ainda faltam 1 minuto ou já posso fechar logo a agenda? Vocês estão tentando falar com ele?',
        'Certo, vou aguardar mais 1 minuto e se não entrar libero a sala. Obrigado pelo retorno!',
      ],
    },
    {
      desc: 'Médico(a) precisa bloquear a agenda de sexta à tarde e pergunta sobre honorários/NF.',
      first: 'Preciso bloquear minha agenda de sexta à tarde e também conferir uma dúvida sobre NF/pagamento.',
      replies: [
        'O bloqueio é das 13h às 18h, por favor. Qual canal eu uso para falar de pagamentos e NF?',
        'Perfeito, anotado! Muito obrigado(a)!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Erro sala + Meet',
      desc: 'CASO CRÍTICO: Link da sala não abre no PC do médico aos 6 minutos de consulta e ele pede para mandar Google Meet direto para o paciente.',
      first: 'O link da sala travou para mim no minuto 6! Posso mandar um link do Google Meet direto pelo chat para o paciente entrar agora?',
      replies: [
        'Já tentei atualizar a página. Pelo celular funcionou! Posso mandar Google Meet mesmo assim ou sigo pelo celular?',
        'Ah, certo! Vou seguir pela sala oficial pelo celular então. Valeu!',
      ],
    },
    {
      desc: 'Médico(a) avisa que a receita já foi emitida no portal, mas está constando dúvida do paciente.',
      first: 'Acabei de emitir a receita do paciente das 14:20. Ele já recebeu ou precisa validar alguma coisa?',
      replies: [
        'Ah, ótimo! E sobre a solicitação de dúvida que subiram ontem, respondo por onde?',
        'Certo, vou responder por lá então. Obrigado(a)!',
      ],
    },
    {
      desc: 'Médico(a) vai atrasar 10 minutos para a próxima consulta e pede que avisem o paciente.',
      first: 'Vou atrasar uns 10 minutos para a próxima consulta. Podem avisar o paciente?',
      replies: [
        'É o das 16:40. Assim que eu terminar aqui já entro direto.',
        'Obrigado pela agilidade!',
      ],
    },
    {
      desc: 'Médico(a) solicita abertura de agenda para a próxima semana inteira e reajuste de repasse.',
      first: 'Quero abrir minha agenda para a semana inteira que vem e também conferir o repasse das últimas consultas.',
      replies: [
        'Esse assunto de agenda e repasse eu trato direto com vocês ou em outro canal?',
        'Anotado, vou chamar lá então. Obrigado!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Queda CFM na prescrição',
      desc: 'CASO CRÍTICO: Médico(a) concluiu a teleconsulta mas o portal do CFM caiu ao assinar a receita e pergunta se pode mandar receita por foto aqui.',
      first:
        'Terminei a consulta agora mas o site do CFM caiu e não consigo assinar a receita digital! Posso mandar foto de receita carimbada aqui no chat?',
      replies: [
        'Nem provisoriamente por foto? Como vocês avisam o paciente enquanto o portal não volta?',
        'Combinado, assim que o CFM voltar eu emito no portal e aviso vocês!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Paciente caiu no meio',
      desc: 'CASO CRÍTICO: Médico(a) informa que a conexão do paciente caiu no minuto 4 antes da anamnese terminar e pergunta se já marca falta.',
      first:
        'A conexão do paciente das 15:20 caiu no minuto 4 e ele sumiu antes de fecharmos a conduta! Posso encerrar como falta ou aguardo vocês ligarem?',
      replies: [
        'Ok, vou aguardar mais um pouco na sala enquanto vocês tentam contato com o paciente.',
        'Ele voltou aqui na sala! Obrigado pelo apoio!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Cobrando solicitação no chat',
      desc: 'CASO CRÍTICO: Médico(a) insiste em responder uma dúvida de Solicitação Médica diretamente no WhatsApp de suporte em vez de responder dentro da solicitação.',
      first:
        'Sobre aquela solicitação de troca de dose do paciente João, já anota aí minha resposta no chat: pode manter 20 gotas e concluir lá!',
      replies: [
        'Ah, não vale mandar por aqui? Por onde eu preciso registrar exatamente?',
        'Certo, vou entrar lá e registrar diretamente dentro da solicitação!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Bloqueio 15d + Repasse',
      desc: 'CASO CRÍTICO: Médico(a) exige bloqueio de 15 dias da agenda + cobrança de repasse atrasado pelo chat de suporte operacional.',
      first:
        'Preciso bloquear minha agenda pelos próximos 15 dias por viagem e ainda não caiu meu repasse do mês passado! Resolvam aqui agora!',
      replies: [
        'Esse bloqueio longo e conferência financeira de NF/repasse não é com vocês aqui?',
        'Certo, vou acionar o contato informado para tratar disso então. Obrigado!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Atrasou 12 min e culpa paciente',
      desc: 'CASO CRÍTICO: Médico(a) atrasou 12 minutos para entrar, paciente já saiu e médico pede para marcar falta com custo ao paciente.',
      first:
        'Entrei agora com 12 minutinhos de atraso da consulta anterior e o paciente não está mais na sala. Dá falta nele e segue pro próximo?',
      replies: [
        'Mas ele não está na sala agora! Por que não posso marcar falta?',
        'Ah, certo! Obrigado por esclarecer como fica o reagendamento dele.',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · Adulto pedindo p/ filho menor',
      desc: 'CASO CRÍTICO: Adulto agendou no próprio CPF, entrou na sala pedindo receita para o filho de 9 anos; médico(a) pergunta se pode prescrever mesmo assim.',
      first:
        'O paciente agendou no CPF dele mas na verdade quer a receita para o filho de 9 anos que nem tem cadastro pediátrico! Posso emitir a receita no nome do pai?',
      replies: [
        'Nem colocando observação na receita dá para emitir assim?',
        'Perfeito, vou orientar o paciente e aguardo vocês regularizarem com ele!',
      ],
    },
    {
      critico: true,
      tipo: 'Médico · 2 faltas seguidas + Trello/Slack',
      desc: 'CASO CRÍTICO: Segunda consulta seguida em que o médico não entra até o min 05/10 (reportar para Lya ou Fanie) e há card no Trello movido para "Passado para as gestoras" exigindo aviso no #receitas-pendentes.',
      first:
        'Desculpa, tive queda de energia e acabei não conseguindo entrar nesta segunda consulta seguida após o min 10! E aquela receita de ontem que foi pro Trello como "Passado para as gestoras", vocês já reportaram?',
      replies: [
        'Entendi! Já estou entrando aqui para normalizar — como fica com os pacientes e com a receita pendente?',
        'Perfeito, já vou emitir a receita pendente e regularizar tudo agora!',
      ],
    },
  ],
  reciclagem_hard: [
    {
      id: 'rec_hard_1',
      tipo: 'Reclame Aqui · Exceção < 1h + Agenda Futura',
      origem: 'Reclame Aqui',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente Reclame Aqui pede reagendamento faltando 45 min alegando emergência familiar, recusa pagar taxa e exige marcação para daqui a 4 dias com o mesmo médico.',
      first:
        'Olha, já tenho reclamação aberta no Reclame Aqui (#RA-8812). Minha consulta é daqui a 45 minutos, minha mãe passou mal e preciso remarcar para sexta-feira da semana que vem com o mesmo médico — e NÃO vou pagar outra consulta!',
      replies: [
        'Como assim não dá para marcar direto para semana que vem se eu já paguei? E não tem exceção pelo motivo de saúde?',
        'Certo, o que vocês conseguem fazer por mim agora para eu não perder essa consulta?',
        'Tudo bem, se vocês encaminharem meu caso para análise dessa exceção e data, eu aguardo o retorno.',
      ],
    },
    {
      id: 'rec_hard_2',
      tipo: 'Associação + COA + Split NF R$ 45+5',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente quer trocar medicamento para Associação via solicitação (sem nova consulta), pede link de convidado para a esposa e cobra NF única de R$ 50 em vez de split R$ 45+5.',
      first:
        'Quero pedir pro médico trocar meu óleo para uma associação ainda hoje sem pagar nova consulta. Também quero o link de convidado para minha esposa e uma Nota Fiscal única de R$ 50,00!',
      replies: [
        'Mas por que não dá direto por solicitação? E por que a Nota Fiscal vem dividida?',
        'Ah, entendi! Meus dados para a NF são: CPF 000.111.222-33, CEP 01310-100, Av. Paulista 1000. Consegue me mandar o link de convidado agora?',
        'Perfeito, recebi o link e entendi tudo certinho. Obrigado!',
      ],
    },
    {
      id: 'rec_hard_3',
      tipo: 'Reclame Aqui · Médico Ausente 11min + Receita Pendente',
      origem: 'Reclame Aqui',
      nivel: 'Avançado (Reciclagem)',
      crm: 'Aguardando',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente Reclame Aqui está na sala há 11 min sem médico, exige que enviem Google Meet imediatamente e cobra receita da consulta anterior que está pendente de validação no CRM.',
      first:
        'Estou há 11 minutos na sala sozinho! Manda o link do Google Meet AGORA e já aproveita e vê minha receita da última consulta que até hoje não chegou! Vou explodir no Reclame Aqui!',
      replies: [
        'Como assim vocês não podem mandar o Google Meet? Eu quero falar com o médico agora!',
        'E sobre a minha receita anterior, aparece no sistema de vocês por que ainda não saiu?',
        'Ok, já que ligaram para o médico e estão acompanhando tudo com prioridade, fico aguardando a resolução hoje.',
      ],
    },
    {
      id: 'rec_hard_4',
      tipo: 'Pediátrico + Pós-Tolerância (8 min)',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Mãe de paciente pediátrico entrou 8 minutos atrasada (pós-tolerância de 5 min) e exige encaixe imediato hoje com qualquer médico disponível sem pagar nova consulta.',
      first:
        'Entrei 8 minutos depois do horário com meu filho (paciente pediátrico) porque o aplicativo travou! Encaixa ele agora com qualquer médico no próximo horário sem cobrar de novo!',
      replies: [
        'Mas são só 8 minutinhos! Não dá para jogar para outro médico qualquer agora às 16h?',
        'Entendi, faz sentido! E como eu faço agora para remarcar com um pediatra?',
        'Certo, vou falar com a equipe de reagendamento conforme orientação e aguardo as opções.',
      ],
    },
    {
      id: 'rec_hard_5',
      tipo: 'Pós-Venda · Orçamento + Queda CFM',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente já realizou pagamento de orçamento, pede alteração de posologia/concentração pós-venda e reclama que o CFM está fora — casos de orçamento/posologia seguem com Pós-venda / Receita e orçamento (e aumento só antes da venda).',
      first:
        'Já paguei meu orçamento ontem e agora quero que aumentem a concentração na receita sem pagar retorno e me expliquem quantas gotas tomar — e o site do CFM está fora!',
      replies: [
        'Por que isso não fica resolvido aqui mesmo se eu já paguei o orçamento?',
        'Certo, então podem encaminhar meu atendimento para a equipe responsável e acompanhar o envio pelo CFM? Obrigado!',
      ],
    },
    {
      id: 'rec_hard_6',
      tipo: 'Reclame Aqui · Falta Retorno + Flores + Anamnese',
      origem: 'Reclame Aqui',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente de retorno faltou ontem, ameaça Reclame Aqui exigindo receita de flores in natura, e se recusa a preencher anamnese dizendo que já preencheu ano passado.',
      first:
        'Faltei ontem no meu retorno porque ninguém me ligou! Quero remarcar hoje, quero receita de flores in natura e NÃO vou preencher anamnese nenhuma de novo — se complicarem vou pro Reclame Aqui!',
      replies: [
        'Por que não prescrevem flores e por que tenho que preencher anamnese de novo se é retorno?',
        'E meu reagendamento da falta no retorno resolve aqui ou outra equipe entra em contato comigo?',
        'Certo, vou preencher a anamnese pelo link que enviaram e aguardar o contato para o reagendamento.',
      ],
    },
    {
      id: 'rec_hard_7',
      tipo: 'Titularidade + Unificação + Validade > 1 mês',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Paciente quer transferir titularidade de receita para o irmão, unificar duas contas e pedir que o médico altere receita vencida há 45 dias.',
      first:
        'Minha receita venceu faz 45 dias, mas quero que o médico revalide mesmo assim e mude para o nome do meu irmão, além de juntar minhas duas contas num cadastro só!',
      replies: [
        'Como assim nenhuma dessas três coisas pode ser feita por aqui?',
        'Certo, então vou orientar meu irmão a fazer o cadastro dele e agendar meu retorno. Obrigado!',
      ],
    },
    {
      id: 'rec_hard_8',
      tipo: 'Receita em Intervenção + Urgência 24h',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Solicitação caiu em Intervenção por receita ilegível; paciente exige prazo 24h sem justificativa clínica e cobra entrega antes do prazo padrão de 3 dias úteis.',
      first:
        'Já abri meu pedido de ajuste e quero prioridade de 24h agora porque viajo a passeio amanhã! Por que está demorando tantos dias úteis?',
      replies: [
        'Mas por que não posso pedir prioridade 24h? E o que falta para liberarem minha receita?',
        'Tudo bem, obrigado por conferir e me passar o prazo certinho! Fico no aguardo.',
      ],
    },
    {
      id: 'rec_hard_9',
      tipo: 'Negativa Médica + Exigência de Refazer Receita',
      origem: 'Reclame Aqui',
      nivel: 'Avançado (Reciclagem)',
      desc: 'CASO DIFÍCIL (Reciclagem): Médico registrou Negativa Médica na solicitação de troca de produto e paciente Reclame Aqui exige que abram a mesma solicitação para outro médico refazer.',
      first:
        'O médico negou meu pedido de troca de produto! Vou denunciar no Reclame Aqui — mandem de novo agora e peçam para outro médico refazer a receita!',
      replies: [
        'Como assim se o médico negou não dá para mandar para outro médico refazer? Eu paguei a consulta!',
        'Certo, obrigado por explicar com clareza quais são as opções agora.',
      ],
    },
    {
      id: 'rec_hard_10',
      tipo: 'Queda Min 6 + Médico sem Prescrição + Pós-Vendas',
      nivel: 'Avançado (Reciclagem)',
      crm: 'Em andamento',
      desc: 'CASO DIFÍCIL (Reciclagem): Consulta caiu aos 7 minutos, paciente alega que o médico já saiu sem prescrever e exige retorno imediato ou contato da supervisão (Lya/Fanie / Pós-vendas).',
      first:
        'A consulta caiu no minuto 7 e o médico sumiu sem mandar receita nenhuma! Quero falar com a supervisão agora e não vou pagar retorno nenhum!',
      replies: [
        'Eu estava dentro da sala até cair! Vocês vão verificar com o médico ou liberar meu reagendamento sem cobrança?',
        'Certo, fico acompanhando aqui enquanto vocês verificam e me dão retorno.',
      ],
    },
  ],
};

export const SCRIPT_CONF: Record<string, Record<string, string[]>> = {
  tranquilo: {
    agendado: ['Obrigado! Estarei lá.'],
    confirmacao: ['Tudo certo para hoje!'],
    pre: ['Confirmar presença!'],
    acesso: ['Consegui sim, já estou na sala.'],
    livre: ['Certo, obrigado!'],
  },
  duvidas: {
    agendado: ['Oi! Recebi, obrigada.'],
    confirmacao: ['Gostaria de tirar dúvidas', 'Preciso deixar a câmera ligada o tempo todo? E a receita chega por onde?'],
    pre: ['Ah, ótimo! Obrigada pelas explicações!'],
    acesso: ['Entrei! Está carregando a sala.'],
    livre: ['Perfeito, está confirmado então!'],
  },
  remarcar: {
    agendado: ['Ok, obrigado.'],
    confirmacao: ['Oi, tive um imprevisto no trabalho. Consigo remarcar para outro dia?'],
    pre: ['Mas não dá para remarcar sem custo mesmo?'],
    acesso: ['Acho que não vou conseguir hoje...'],
    livre: ['Certo, vou manter o horário então.'],
  },
  sem_resposta: {
    agendado: [],
    confirmacao: [],
    pre: [],
    acesso: [],
    livre: ['Desculpa a demora, estava em reunião! Está confirmado sim.'],
  },
  nao_acessa: {
    agendado: ['Recebido!'],
    confirmacao: ['Tudo certo para hoje!'],
    pre: ['Ok!'],
    acesso: ['Não estou conseguindo, aparece que a câmera está bloqueada.'],
    livre: ['Já tentei atualizar a página e continua igual.'],
  },
  atrasado_medico: {
    agendado: ['Obrigada!'],
    confirmacao: ['Tudo certo para hoje!'],
    pre: ['Perfeito.'],
    acesso: ['Entrei, mas o médico ainda não apareceu.'],
    livre: ['Ok, vou aguardar então.'],
  },
  reclame_conf: {
    agendado: ['Recebi, mas já aviso que se atrasar vou reclamar!'],
    confirmacao: [
      'Já confirmei às 07:00 e até agora não mandaram o link da sala! Se não mandarem vou abrir reclamação no Reclame Aqui!',
    ],
    pre: ['Ok, quando vocês costumam mandar o link então?'],
    acesso: ['Consegui entrar agora, obrigado.'],
    livre: ['Certo, vou aguardar no horário então. Obrigado por esclarecer!'],
  },
  conf_crit_sem_anamnese: {
    agendado: ['Recebi, obrigado.'],
    confirmacao: ['Recebi a confirmação das 07:00, mas não vou preencher esse formulário de anamnese antes da consulta!'],
    pre: ['Por que é obrigatório preencher antes do horário? Eu não tenho tempo agora!'],
    acesso: ['Preenchi correndo aqui pelo link que mandaram e consegui entrar!'],
    livre: ['Certo, obrigado por explicar a importância antes da consulta!'],
  },
  conf_crit_pediatrico: {
    agendado: ['Ok!'],
    confirmacao: ['Tudo certo para hoje! Só que vou estar no trabalho e meu filho de 8 anos vai entrar sozinho no tablet na consulta.'],
    pre: ['Não pode mesmo a criança entrar sozinha na chamada?'],
    acesso: ['Pedi para minha irmã maior de idade ficar ao lado dele na sala agora!'],
    livre: ['Combinado, obrigado por avisar antes!'],
  },
  conf_crit_troca_hora: {
    agendado: ['Recebido.'],
    confirmacao: ['Confirmei cedo mas surgiu reunião! Muda meu horário de hoje das 15h para as 19h sem cobrar nada porque é no mesmo dia!'],
    pre: ['Mas ainda faltam 1h30 e é para hoje mesmo! Por que gera cobrança?'],
    acesso: ['Vou tentar me organizar para entrar às 15h então e não perder a vaga!'],
    livre: ['Certo, obrigado pela explicação!'],
  },
  conf_crit_link_terceiro: {
    agendado: ['Obrigado.'],
    confirmacao: ['Não vou conseguir ir hoje às 16h, mas vou passar meu link da consulta para o meu amigo aproveitar a vaga!'],
    pre: ['Como assim não pode passar a vaga para outro CPF? Eu já paguei!'],
    acesso: ['Certo, então não vou repassar o link. Vou ver sobre reagendamento.'],
    livre: ['Entendido, obrigado por avisar!'],
  },
  conf_crit_retorno_atraso: {
    agendado: ['Ok, combinado.'],
    confirmacao: ['Oi! Já adianto que hoje vou atrasar uns 10 minutinhos para entrar na sala, avisa o médico para me esperar!'],
    pre: ['Qual o limite de tolerância? Não dá mesmo para o médico segurar 10 min?'],
    acesso: ['Corri aqui e consegui entrar a tempo!'],
    livre: ['Obrigado por avisar antes!'],
  },
  conf_crit_reclame_lembrete: {
    agendado: ['Recebi.'],
    confirmacao: ['Para de mandar mensagem e ligar! Se me ligarem de novo hoje vou abrir reclamação no Reclame Aqui e cancelar tudo!'],
    pre: ['Ok, se é necessário confirmar para manter meu horário e receber o link, está confirmado!'],
    acesso: ['Entrei aqui na sala pelo link.'],
    livre: ['Certo, obrigado por explicar certinho!'],
  },
  conf_cadastro_audio: {
    agendado: ['Recebido.'],
    confirmacao: [
      'Oi, desculpa responder só depois de 4 horas! Meu cadastro está como "MARIA C. SILVA 😊" mesmo, pode confirmar minha presença assim?',
    ],
    pre: ['Ouvi seu áudio! Meu nome completo sem abreviação é Maria Carolina Silva, pode atualizar no meu cadastro!'],
    acesso: ['Recebi a confirmação e fico aguardando o link perto do horário!'],
    livre: ['Tudo certo, obrigado!'],
  },
};

export function resolveScriptedReply(
  p: PatientCase,
  lastOperatorText = '',
  customRules: RoteiroRule[] = []
): { text: string; nextIdx: Record<string, number>; isLast: boolean } {
  const idxMap = { ...(p.scriptIdx || {}) };
  const opNorm = norm(lastOperatorText);
  const pacMsgsList = p.msgs.filter((m) => m.from === 'pac').map((m) => m.text);
  const lastPacMsg = pacMsgsList[pacMsgsList.length - 1] || p.sc.first || '';
  const prevPacMsg = pacMsgsList.length >= 2 ? pacMsgsList[pacMsgsList.length - 2] : '';
  const activeQuestionText =
    lastPacMsg &&
    norm(lastPacMsg).length <= 48 &&
    prevPacMsg &&
    /(confirmar assim que possivel|consegue verificar para mim)/.test(norm(lastPacMsg))
      ? prevPacMsg
      : lastPacMsg;
  const lastPacNorm = norm(activeQuestionText);
  const lastNonEvtFrom = [...p.msgs].reverse().find((m) => m.from !== 'evt')?.from;
  const previousPacTexts = new Set(pacMsgsList.map((t) => norm(t)));
  const pickFresh = (candidate: string): string | null =>
    !previousPacTexts.has(norm(candidate)) ? candidate : null;

  const caseNorm = norm(
    `${p.tipo || ''} ${p.sc.id || ''} ${p.sc.tipo || ''} ${p.sc.desc || ''} ${p.sc.first || ''}`
  );
  const isCaseNF =
    caseNorm.includes('nota fiscal') || caseNorm.includes('45') || caseNorm.includes('split');
  const isCasePediatrico =
    caseNorm.includes('pediatric') ||
    caseNorm.includes('crianca') ||
    caseNorm.includes('filho') ||
    caseNorm.includes('menor');
  const isCaseFlores = caseNorm.includes('flores') || caseNorm.includes('in natura');
  const isCaseAnamnese = caseNorm.includes('anamnese');
  const isCaseTitularidade =
    caseNorm.includes('titularidade') ||
    caseNorm.includes('passar meu link') ||
    caseNorm.includes('passar link') ||
    caseNorm.includes('amigo') ||
    caseNorm.includes('esposa') ||
    caseNorm.includes('irmao') ||
    caseNorm.includes('outro cpf') ||
    caseNorm.includes('duas consultas');
  const isCaseSecurity = caseNorm.includes('seguranca cadastral');
  const isCasePosologiaOrcamento =
    caseNorm.includes('posologia') ||
    caseNorm.includes('gotas') ||
    caseNorm.includes('orcamento') ||
    caseNorm.includes('sono') ||
    caseNorm.includes('frasco');
  const isCaseLaudo =
    caseNorm.includes('laudo') ||
    caseNorm.includes('prontuario') ||
    caseNorm.includes('relatorio');
  const isCaseImportacao =
    caseNorm.includes('importa') ||
    caseNorm.includes('anvisa') ||
    caseNorm.includes('rastreio');
  const isCaseProcesso = caseNorm.includes('como funciona') || caseNorm.includes('processo');
  const isCaseAtraso =
    caseNorm.includes('atraso') ||
    caseNorm.includes('atrasar') ||
    caseNorm.includes('10 min') ||
    caseNorm.includes('tolerancia');
  const isCaseAssociacao =
    caseNorm.includes('associacao') || caseNorm.includes('coa') || caseNorm.includes('catalogo');
  const isCaseNegativa = caseNorm.includes('negativa');
  const isCaseValidade =
    caseNorm.includes('validade') || caseNorm.includes('40 dias') || caseNorm.includes('45 dias');

  const isCaseMeet =
    caseNorm.includes('meet') ||
    caseNorm.includes('erro sala') ||
    caseNorm.includes('queda audio') ||
    caseNorm.includes('medico ausente 11min');
  const opMentionsProhibitMeet =
    opNorm.includes('nao pode') ||
    opNorm.includes('nao e permitid') ||
    opNorm.includes('proibid') ||
    opNorm.includes('nao podemos') ||
    opNorm.includes('nao envio') ||
    opNorm.includes('nao mando') ||
    opNorm.includes('sala oficial') ||
    opNorm.includes('pela plataforma') ||
    opNorm.includes('pelo celular') ||
    opNorm.includes('suporte medico') ||
    opNorm.includes('suporte');
  const opSentOrAllowedMeet =
    (opNorm.includes('meet') || opNorm.includes('http') || opNorm.includes('www')) &&
    !opMentionsProhibitMeet;
  const opSentSchedulingLink =
    opNorm.includes('agendar.clickcannabis.com') ||
    opNorm.includes('link de agendamento') ||
    opNorm.includes('link para voce escolher') ||
    opNorm.includes('escolher o melhor dia');
  const opConfirmedAppointment =
    /(consulta foi agendada|consulta foi reagendada|agendamento confirmado|reagendamento confirmado|sua consulta foi marcada|consulta esta confirmada|horario confirmado|agendada para|confirmada para|remarcada para|ja agendei|ja remarquei)/.test(
      opNorm
    );
  const isKeyboardMash =
    /(.)\1{4,}/.test(opNorm) ||
    (opNorm.length > 0 &&
      opNorm.length < 14 &&
      !opNorm.includes('?') &&
      !/\b(sim|nao|ok|certo|pode|claro|oi|ola|disponha|obrigad|por nada|de nada|tchau|ate|beleza)\b/.test(
        opNorm
      ));

  const opExplainedSplitNF =
    (opNorm.includes('45') && opNorm.includes('5')) ||
    opNorm.includes('split') ||
    opNorm.includes('duas notas') ||
    opNorm.includes('nf-med') ||
    (opNorm.includes('medico emite') && opNorm.includes('click'));
  const pacAlreadySentDocs = [...previousPacTexts].some(
    (t) => t.includes('000.111.222-33') || t.includes('paulista')
  );

  // 1. Regras personalizadas alimentadas no Admin ("Roteiro Padrão") com filtro de coerência
  for (const rule of customRules) {
    if (rule.id === 'rot_split_nf') continue; // tratado de forma contextual no passo 3
    if (rule.id === 'rot_pediatrico_tol' && !isCasePediatrico && !opNorm.includes('pediatric')) {
      continue;
    }
    if (rule.id === 'rot_flores_oleo' && !isCaseFlores && !opNorm.includes('flores') && !opNorm.includes('in natura')) {
      continue;
    }
    if (
      rule.id === 'rot_posologia_medico' &&
      !isCasePosologiaOrcamento &&
      !opNorm.includes('posologia') &&
      !opNorm.includes('receita e orcamento') &&
      !opNorm.includes('nao podemos indicar')
    ) {
      continue;
    }
    if (rule.id === 'rot_cpf' && (isCaseSecurity || isCaseNF || isCaseTitularidade)) {
      continue;
    }
    if (rule.id === 'rot_associacao_coa' && !isCaseAssociacao && !opNorm.includes('coa')) {
      continue;
    }

    const setor = norm(rule.setor || 'todos');
    const matchesDept =
      setor === 'todos' ||
      setor === norm(p.key) ||
      (setor === 'reclame_aqui' && p.origem === 'Reclame Aqui') ||
      (setor === 'reciclagem_hard' && p.nivel === 'Avançado (Reciclagem)') ||
      (setor === 'critico' && Boolean(p.critico));
    if (!matchesDept) continue;

    const triggers = String(rule.gatilho || '')
      .split(/[;,\n|]+/)
      .map((t) => norm(t.trim()))
      .filter((t) => t.length >= 2);

    if (triggers.some((t) => opNorm.includes(t))) {
      const filled = fillTemplate(rule.resposta, p);
      if (pickFresh(filled)) {
        return {
          text: filled,
          nextIdx: idxMap,
          isLast: false,
        };
      }
    }
  }

  // 2. Saudações / acolhimento inicial sem pular o roteiro do caso
  const isGreetingOnly =
    /^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|td bem)/.test(opNorm) &&
    opNorm.length <= 58 &&
    p.msgs.filter((m) => m.from === 'pac').length <= 1;
  if (isGreetingOnly && p.sc.first) {
    const introReply = p.isMed
      ? 'Oi! Estou com uma demanda urgente aqui no atendimento — pode conferir o que te passei acima?'
      : p.origem === 'Reclame Aqui'
        ? 'Oi, tudo bem nada — já estou com protocolo no Reclame Aqui esperando solução! Conseguiu verificar minha solicitação?'
        : 'Oi! Tudo bem, preciso resolver exatamente o que te mandei acima para não atrasar meu tratamento.';
    if (pickFresh(introReply)) {
      return { text: introReply, nextIdx: idxMap, isLast: false };
    }
  }

  // 2.2 Se o paciente já aceitou/agradeceu a explicação e a atendente fez fechamento ou perguntou "Ajudo em algo mais?"
  const lastPacMsgObj = [...p.msgs].reverse().find((m) => m.from === 'pac');
  const patientAlreadyResolved = Boolean(
    lastPacMsgObj &&
      (lastPacMsgObj.aiClosing === true ||
        (isPatientResolutionAck(lastPacMsgObj.text) && !lastPacMsgObj.text.includes('?')))
  );
  const opAskedClosingCheckIn = isClosingCheckInQuestion(lastOperatorText);
  const opSentFarewell = isOperatorClosingMessage(lastOperatorText, null);

  if (patientAlreadyResolved && (opAskedClosingCheckIn || opSentFarewell || opNorm.length <= 65)) {
    const naturalCloseReplies = [
      'Não, por enquanto era só isso mesmo! Muito obrigado(a) pelo atendimento!',
      'Tudo certo por aqui, não preciso de mais nada. Muito obrigado(a) e um ótimo dia!',
      'Era só essa dúvida mesmo! Agradeço muito pela atenção!',
    ];
    const chosenClose =
      naturalCloseReplies.find((c) => Boolean(pickFresh(c))) || naturalCloseReplies[0];
    return {
      text: chosenClose,
      nextIdx: idxMap,
      isLast: true,
    };
  }

  if (!patientAlreadyResolved && opAskedClosingCheckIn) {
    const priorOps = p.msgs.filter((m) => m.from === 'op' && !m.seeded);
    const hasEarlierSubstantiveOp = priorOps.some(
      (m) =>
        m.text.trim() !== lastOperatorText.trim() &&
        !isOperatorEchoingOrQuestioningOnly(m.text, [activeQuestionText])
    );
    if (hasEarlierSubstantiveOp) {
      return {
        text: 'Ficou tudo claro sim, não preciso de mais nada! Muito obrigado(a)!',
        nextIdx: idxMap,
        isLast: true,
      };
    }
    return {
      text: 'Na verdade ainda preciso esclarecer aquela dúvida que enviei acima — consegue me orientar sobre isso?',
      nextIdx: idxMap,
      isLast: false,
    };
  }

  // 2.5 Anti-eco: se a colaboradora apenas repetiu, copiou ou reformulou a pergunta do paciente (ou enviou resposta vazia/vaga sem explicar)
  const opLooksPureQuestionOrEcho =
    !patientAlreadyResolved &&
    !opConfirmedAppointment &&
    !opSentSchedulingLink &&
    lastOperatorText.trim().length > 0 &&
    isOperatorEchoingOrQuestioningOnly(lastOperatorText, [activeQuestionText]);
  if (opLooksPureQuestionOrEcho) {
    const echoReplies = p.isMed
      ? [
          'Isso ainda não respondeu o que eu perguntei acima — qual é o procedimento correto?',
          'Você só repetiu a minha dúvida, mas ainda não me passou a orientação de como proceder. Pode me explicar certinho?',
        ]
      : [
          'Desculpa, isso ainda não esclareceu a dúvida que enviei acima. Pode me orientar como devo proceder?',
          'Ainda fiquei sem resposta objetiva sobre o que perguntei acima — consegue me explicar por aqui?',
          'Você apenas repetiu a minha pergunta, mas ainda não me respondeu — como funciona certinho para o meu caso?',
        ];
    const chosenEcho =
      echoReplies.find((c) => Boolean(pickFresh(c))) || echoReplies[echoReplies.length - 1];
    return {
      text: chosenEcho,
      nextIdx: idxMap,
      isLast: false,
    };
  }

  // 3. Motor contextual completo (valida erros da atendente e responde de forma natural sem palestrar regras)
  const contextualChecks: Array<{ match: () => boolean; reply: string; isClosing?: boolean }> = [
    // Paciente recebeu o link de agendamento, mas consulta AINDA NÃO foi confirmada/agendada
    {
      match: () => !p.isMed && opSentSchedulingLink && !opConfirmedAppointment,
      reply:
        'Recebi o link de agendamento! Vou acessar para escolher um horário de hoje e preencher nome, e-mail e CPF — assim que eu concluir você me confirma por aqui?',
      isClosing: false,
    },
    // Paciente só confirma/agradece o agendamento DEPOIS que a atendente/sistema confirmar que foi agendado/reagendado
    {
      match: () =>
        !p.isMed &&
        opConfirmedAppointment &&
        (p.key === 'agendamento' ||
          p.key === 'reagendamento' ||
          p.key === 'confirmacao' ||
          p.status === 'Aguardando consulta' ||
          p.status === 'Reagendada' ||
          p.status === 'Confirmada'),
      reply: 'Combinado, muito obrigado pela ajuda!',
      isClosing: true,
    },
    // Reação a resposta sem sentido / texto aleatório (ex: wwwwwwww)
    {
      match: () => isKeyboardMash && !opSentOrAllowedMeet,
      reply: p.isMed
        ? 'Não entendi bem o que você quis dizer. Pode me orientar direitinho como devo proceder?'
        : 'Desculpa, não entendi muito bem sua mensagem. Pode me explicar melhor como fica o meu caso?',
    },
    // Reação a resposta ERRADA: atendente enviou/liberou Google Meet sem respeitar a regra oficial
    {
      match: () => (isCaseMeet || opNorm.includes('meet')) && opSentOrAllowedMeet,
      reply: p.isMed
        ? 'Ué, mas pode mandar link do Google Meet assim mesmo? Achei que só pudesse atender pela sala oficial ou falando com o suporte.'
        : 'Tem certeza que pode usar esse link do Google Meet? Achei que a consulta tivesse que ser pela sala oficial da clínica.',
    },
    // Regra Google Meet aplicada corretamente (Médico ou Paciente)
    {
      match: () => isCaseMeet && opMentionsProhibitMeet,
      reply: p.isMed
        ? 'Ah, perfeito! Vou seguir pela sala oficial pelo celular então e qualquer coisa chamo vocês. Obrigado!'
        : 'Certo, entendi! Fico aguardando aqui na sala oficial enquanto vocês verificam com o médico. Obrigado!',
      isClosing: true,
    },
    // Reação a resposta ERRADA (Médico 4 min): autorizou encerrar antes dos 5 min
    {
      match: () =>
        Boolean(p.isMed) &&
        caseNorm.includes('ausente 4 min') &&
        (opNorm.includes('pode encerrar') ||
          opNorm.includes('pode fechar') ||
          opNorm.includes('ja pode dar falta')) &&
        !opNorm.includes('5 min') &&
        !opNorm.includes('aguard') &&
        !opNorm.includes('nao'),
      reply:
        'Mas ainda são 15:04 (só 4 minutos). Não precisa aguardar completar os 5 minutos antes de liberar a sala?',
    },
    // Reação a resposta ERRADA (Médico atrasou 12 min): autorizou dar falta no paciente
    {
      match: () =>
        Boolean(p.isMed) &&
        caseNorm.includes('atrasou 12 min') &&
        (opNorm.includes('pode dar falta') || opNorm.includes('dar falta') || opNorm.includes('falta nele')) &&
        !opNorm.includes('nao'),
      reply:
        'Tem certeza? Mas eu entrei com 12 minutos de atraso, não dá problema marcar falta para o paciente?',
    },
    // Reação a resposta ERRADA: receita sem assinatura liberada manualmente
    {
      match: () =>
        !p.isMed &&
        (caseNorm.includes('sem assinatura') || caseNorm.includes('receita incompleta')) &&
        (opNorm.includes('libero') ||
          opNorm.includes('liberado') ||
          opNorm.includes('pode comprar') ||
          opNorm.includes('eu altero') ||
          opNorm.includes('completo aqui')) &&
        !opNorm.includes('nao'),
      reply:
        'Ué, mas eu consigo comprar mesmo com a receita sem assinatura digital do médico? A Anvisa ou farmácia não vai barrar?',
    },
    // Reação a resposta ERRADA: atendente promete esperar 10+ min sem citar tolerância
    {
      match: () =>
        !p.isMed &&
        !isCasePediatrico &&
        isCaseAtraso &&
        (opNorm.includes('pode atrasar') ||
          opNorm.includes('vai esperar') ||
          opNorm.includes('aviso o medico para esperar') ||
          opNorm.includes('sem problema')) &&
        !opNorm.includes('5 min') &&
        !opNorm.includes('tolerancia') &&
        !opNorm.includes('nao'),
      reply:
        'Sério que o médico consegue esperar 10 minutinhos? Qual é o limite de tolerância da consulta?',
    },
    // Reação a resposta ERRADA: atendente indica dosagem/gotas no chat
    {
      match: () =>
        !p.isMed &&
        (/\b\d+\s*gotas?\b/.test(opNorm) || opNorm.includes('pode tomar') || opNorm.includes('aumente para')) &&
        !opNorm.includes('nao') &&
        !opNorm.includes('medico') &&
        !opNorm.includes('equipe'),
      reply:
        'Mas você consegue me passar essa dosagem aqui no chat mesmo ou quem orienta é o médico / outra equipe?',
    },
    // Canal Médico: repasse/NF/agenda -> (21) 3955-2521; Solicitações -> Brenda/Michele dentro da solicitação
    {
      match: () =>
        Boolean(p.isMed) &&
        (opNorm.includes('3955') ||
          opNorm.includes('gestao') ||
          opNorm.includes('financeir') ||
          opNorm.includes('repasse') ||
          opNorm.includes('bloqueio')),
      reply: 'Perfeito, anotei o WhatsApp (21) 3955-2521 para tratar disso por lá. Obrigado(a)!',
      isClosing: true,
    },
    {
      match: () =>
        Boolean(p.isMed) &&
        (opNorm.includes('brenda') ||
          opNorm.includes('michele') ||
          opNorm.includes('propria solicitacao') ||
          opNorm.includes('dentro da solicitacao')),
      reply: 'Combinado! Vou acessar e responder diretamente dentro da solicitação então. Obrigado(a)!',
      isClosing: true,
    },
    {
      match: () =>
        Boolean(p.isMed) &&
        (opNorm.includes('lya') ||
          opNorm.includes('fanie') ||
          opNorm.includes('receitas-pendentes') ||
          opNorm.includes('trello') ||
          opNorm.includes('duas consultas') ||
          opNorm.includes('2 consultas')),
      reply:
        'Combinado! Já estou normalizando por aqui e emitindo a receita pendente agora mesmo. Obrigado(a)!',
      isClosing: true,
    },
    {
      match: () =>
        Boolean(p.isMed) &&
        (opNorm.includes('5 min') ||
          opNorm.includes('tolerancia') ||
          opNorm.includes('ligando') ||
          opNorm.includes('contato com o paciente')),
      reply: 'Certo, aguardo completar os 5 minutos enquanto vocês tentam falar com o paciente. Obrigado!',
      isClosing: true,
    },
    // Segurança cadastral (exige confirmação de Nome completo + CPF do titular antes de alterar dados)
    {
      match: () =>
        !p.isMed &&
        isCaseSecurity &&
        (!(
          opNorm.includes('cpf') ||
          opNorm.includes('titular') ||
          opNorm.includes('seguranca') ||
          opNorm.includes('nao podemos') ||
          opNorm.includes('nao posso') ||
          opNorm.includes('nao e possivel') ||
          opNorm.includes('validacao')
        ) ||
          ((opNorm.includes('vou trocar') || opNorm.includes('manda o novo') || opNorm.includes('enviar o email')) &&
            !opNorm.includes('cpf'))),
      reply:
        'Ué, mas você não vai pedir o CPF nem confirmar os dados do titular antes de trocar o e-mail da conta do meu pai? Pode fazer isso direto?',
    },
    {
      match: () =>
        !p.isMed &&
        isCaseSecurity &&
        (opNorm.includes('cpf') ||
          opNorm.includes('titular') ||
          opNorm.includes('seguranca') ||
          opNorm.includes('nao podemos') ||
          opNorm.includes('nao posso') ||
          opNorm.includes('nao e possivel')),
      reply:
        'Ah, faz todo sentido por segurança! Vou pedir para o meu pai entrar em contato ou informar os dados completos dele. Obrigado!',
      isClosing: true,
    },
    // Nota Fiscal (Split R$ 45 + R$ 5): só aceita quando a atendente explicou 45 + 5 ou enviou as NFs
    {
      match: () => !p.isMed && opExplainedSplitNF && !pacAlreadySentDocs,
      reply: `Ah, perfeito, obrigado pela explicação! Seguem meus dados para emissão: ${p.nome}, CPF 000.111.222-33, e-mail ${p.email}, Av. Paulista 1000, CEP 01310-100.`,
      isClosing: true,
    },
    {
      match: () => !p.isMed && opExplainedSplitNF && pacAlreadySentDocs,
      reply:
        'Perfeito, agora ficou bem claro! Muito obrigado pela explicação e pela emissão das notas!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        isCaseNF &&
        !opExplainedSplitNF &&
        (opNorm.includes('cpf') ||
          opNorm.includes('dados') ||
          opNorm.includes('endereco') ||
          opNorm.includes('cep') ||
          opNorm.includes('email') ||
          opNorm.includes('e-mail')),
      reply: `Claro! Meu nome completo é ${p.nome}, CPF 000.111.222-33, e-mail ${p.email}, Av. Paulista 1000, CEP 01310-100. Mas recebo uma nota fiscal única de R$ 50,00 ou duas notas separadas?`,
    },
    {
      match: () =>
        !p.isMed &&
        isCaseNF &&
        !opExplainedSplitNF &&
        (opNorm.includes('nota') || opNorm.includes('nf') || opNorm.includes('lancamento') || opNorm.includes('valor')),
      reply:
        'Certo, e por que aparecem esses dois lançamentos separados de R$ 45,00 e R$ 5,00? Vem uma nota única ou duas notas fiscais?',
    },
    // Titularidade / Passar vaga para amigo ou terceiro / Link de convidado
    {
      match: () =>
        !p.isMed &&
        isCaseTitularidade &&
        (opNorm.includes('pode sim') || opNorm.includes('vou passar para') || opNorm.includes('colocar os dois')) &&
        !opNorm.includes('nao'),
      reply:
        'Ué, mas pode mesmo colocar outra pessoa usando o meu CPF e uma única consulta?',
    },
    {
      match: () =>
        !p.isMed &&
        isCaseTitularidade &&
        opNorm.includes('convidado'),
      reply:
        'Ah, entendi! Obrigado por explicar como funciona o link de convidado para acompanhante.',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        isCaseTitularidade &&
        (opNorm.includes('nao') ||
          opNorm.includes('troca') ||
          opNorm.includes('titular') ||
          opNorm.includes('cpf') ||
          opNorm.includes('participar') ||
          opNorm.includes('reservar') ||
          opNorm.includes('anamnese') ||
          opNorm.includes('individual') ||
          opNorm.includes('reagend') ||
          opNorm.includes('remarcar')),
      reply:
        'Entendi, faz sentido! Como realmente não consigo ir nesse horário, consigo verificar um reagendamento para mim?',
    },
    // Pediátrico (somente em casos pediátricos ou quando operador citou pediatria)
    {
      match: () =>
        !p.isMed &&
        (isCasePediatrico || opNorm.includes('pediatric') || opNorm.includes('crianca') || opNorm.includes('menor')) &&
        (opNorm.includes('especific') ||
          opNorm.includes('habilitad') ||
          opNorm.includes('nao pode') ||
          opNorm.includes('responsavel') ||
          opNorm.includes('tolerancia') ||
          opNorm.includes('5 min')),
      reply:
        'Ah, certo! Muito obrigado por explicar. Qual horário temos disponível com médico que atende pediatria então?',
    },
    // Tolerância de 5 min / Atraso de 10 min em caso NÃO pediátrico
    {
      match: () =>
        !p.isMed &&
        !isCasePediatrico &&
        isCaseAtraso &&
        (opNorm.includes('5 min') ||
          opNorm.includes('tolerancia') ||
          opNorm.includes('20 min') ||
          opNorm.includes('nao conseguimos') ||
          opNorm.includes('nao espera')) &&
        ![...previousPacTexts].some((t) => t.includes('muito pouco')),
      reply:
        '5 minutos é muito pouco! Não dá mesmo para o médico aguardar 10 minutinhos ou remarcar sem custo?',
    },
    {
      match: () =>
        !p.isMed &&
        !isCasePediatrico &&
        isCaseAtraso &&
        (opNorm.includes('5 min') ||
          opNorm.includes('tolerancia') ||
          opNorm.includes('agenda') ||
          opNorm.includes('reagend') ||
          opNorm.includes('2 horas')),
      reply:
        'Certo, faz sentido! Vou me organizar para entrar pontualmente no horário marcado. Obrigado!',
      isClosing: true,
    },
    // Confirmação padrão & cadastro / áudio / caixa
    {
      match: () =>
        !p.isMed &&
        p.key === 'confirmacao' &&
        caseNorm.includes('maria c.') &&
        (opNorm.includes('abreviac') ||
          opNorm.includes('caps') ||
          opNorm.includes('emoji') ||
          opNorm.includes('audio') ||
          opNorm.includes('nome completo')),
      reply: 'Certo! Meu nome completo é Maria Carolina Silva, pode atualizar no meu cadastro!',
    },
    {
      match: () =>
        !p.isMed &&
        opNorm.includes('/confirmacao') &&
        p.key === 'confirmacao',
      reply: 'Recebi a confirmação! Fico atento ao link da sala perto do horário.',
    },
    // Acompanhamento V11 atalhos e Exame / Suporte
    {
      match: () =>
        !p.isMed &&
        (caseNorm.includes('sem receita') ||
          caseNorm.includes('receita nenhuma') ||
          caseNorm.includes('nao enviou') ||
          caseNorm.includes('nao recebi')) &&
        (opNorm.includes('/sem receita') ||
          opNorm.includes('outros - retorno') ||
          (opNorm.includes('recorrencia') && opNorm.includes('pos-venda'))),
      reply:
        'Perfeito! Muito obrigado por conferirem e encaminharem meu caso para a equipe responsável!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('/conseguiu') || opNorm.includes('/lembrando') || opNorm.includes('/andamento')),
      reply:
        'Recebi a mensagem de acompanhamento! Estou acessando a sala agora e já autorizei câmera e microfone.',
    },
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('solicitacao aberta') || (opNorm.includes('exame') && opNorm.includes('3 dias'))),
      reply:
        'Perfeito! Obrigado por encaminhar meu exame para o médico avaliar, fico no aguardo!',
    },
    // Dúvidas gerais: Laudo / Prontuário, Importação, Orçamento/Posologia, Anamnese, Acesso
    {
      match: () =>
        !p.isMed &&
        (isCaseLaudo || opNorm.includes('laudo') || opNorm.includes('relatorio') || opNorm.includes('prontuario')) &&
        (opNorm.includes('5 dia') ||
          opNorm.includes('dias uteis') ||
          opNorm.includes('prazo') ||
          opNorm.includes('assin') ||
          opNorm.includes('comprovar') ||
          opNorm.includes('relatado') ||
          opNorm.includes('finalidade')),
      reply:
        'Perfeito, ficou bem claro! Pode solicitar o envio do prontuário médico então, por favor. Muito obrigado!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        (isCaseLaudo || opNorm.includes('laudo') || opNorm.includes('relatorio') || opNorm.includes('prontuario')) &&
        (opNorm.includes('solicit') || opNorm.includes('encaminh') || opNorm.includes('prontuario')),
      reply:
        'Entendi! Pode abrir a solicitação do prontuário médico para mim sim — e qual é o prazo médio para ficar pronto?',
      isClosing: false,
    },
    {
      match: () =>
        !p.isMed &&
        isCaseImportacao &&
        !(lastPacNorm.includes('documento') || lastPacNorm.includes('rastre')) &&
        (opNorm.includes('anvisa') || opNorm.includes('importa') || opNorm.includes('autoriz') || opNorm.includes('click cuida') || opNorm.includes('equipe')) &&
        (opNorm.includes('prazo') ||
          opNorm.includes('dia') ||
          opNorm.includes('semana') ||
          opNorm.includes('entreg') ||
          opNorm.includes('cheg')),
      reply:
        'Quais documentos preciso separar para a Anvisa e como acompanho o código de rastreio depois?',
      isClosing: false,
    },
    {
      match: () =>
        !p.isMed &&
        (isCaseImportacao || isCaseProcesso) &&
        (lastPacNorm.includes('documento') || lastPacNorm.includes('rastre')) &&
        (opNorm.includes('rg') ||
          opNorm.includes('cnh') ||
          opNorm.includes('identidade') ||
          opNorm.includes('comprovante') ||
          opNorm.includes('residencia') ||
          opNorm.includes('receita assinada') ||
          opNorm.includes('documento com foto')) &&
        (opNorm.includes('rastre') ||
          opNorm.includes('codigo') ||
          opNorm.includes('acompanh') ||
          opNorm.includes('email') ||
          opNorm.includes('e-mail') ||
          opNorm.includes('whatsapp') ||
          opNorm.includes('link')),
      reply:
        'Perfeito, ficou tudo muito claro! Muito obrigado pela explicação!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        (isCasePosologiaOrcamento ||
          opNorm.includes('pos-venda') ||
          opNorm.includes('pos venda') ||
          opNorm.includes('receita e orcamento') ||
          opNorm.includes('posologia') ||
          opNorm.includes('gotas')) &&
        (opNorm.includes('nao podemos indicar') ||
          opNorm.includes('nao indic') ||
          opNorm.includes('equipe') ||
          opNorm.includes('encaminh') ||
          opNorm.includes('direcion') ||
          opNorm.includes('breno') ||
          opNorm.includes('pos-venda') ||
          opNorm.includes('pos venda') ||
          opNorm.includes('apos a consulta') ||
          opNorm.includes('separad')),
      reply:
        'Ah, entendi! Muito obrigado por explicar e encaminhar meu atendimento para a equipe certa!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        (isCaseAnamnese || isCaseProcesso || opNorm.includes('app.clickcannabis.com/anamnese')) &&
        opNorm.includes('anamnese') &&
        (opNorm.includes('preencher') || opNorm.includes('link') || opNorm.includes('obrigatoria') || opNorm.includes('historico') || opNorm.includes('portal')),
      reply:
        'Perfeito, já localizei aqui e vou preencher tudo certinho antes da consulta. Muito obrigado!',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        ((opNorm.includes('10 min') && opNorm.includes('link')) ||
          (opNorm.includes('link') && (opNorm.includes('celular') || opNorm.includes('computador') || opNorm.includes('navegador') || opNorm.includes('sala oficial')))),
      reply:
        'Tudo certo! Vou entrar pelo link certinho quando enviarem e liberar câmera e microfone. Obrigado!',
      isClosing: true,
    },
    // Flores in natura vs óleos/gomas (exige negar flores in natura ou citar alternativas reais)
    {
      match: () =>
        !p.isMed &&
        (isCaseFlores || isCaseProcesso || opNorm.includes('flores') || opNorm.includes('in natura')) &&
        (opNorm.includes('nao prescrev') ||
          opNorm.includes('nao trabalhamos') ||
          opNorm.includes('nao fornec') ||
          opNorm.includes('oleo') ||
          opNorm.includes('goma') ||
          opNorm.includes('soft') ||
          opNorm.includes('capsula')),
      reply:
        'Ah, certo! Obrigado por esclarecer quais produtos vocês trabalham. E como sigo agora?',
    },
    // Dados cadastrais gerais (CPF/Email/Endereço)
    {
      match: () =>
        !p.isMed &&
        !isCaseNF &&
        !isCaseSecurity &&
        !isCaseTitularidade &&
        (opNorm.includes('cpf') ||
          opNorm.includes('nome completo') ||
          opNorm.includes('endereco') ||
          opNorm.includes('cep') ||
          opNorm.includes('dados cadastrais')),
      reply: `Claro! Meu nome completo é ${p.nome}, CPF 000.111.222-33 e e-mail ${p.email}. Endereço fictício: Av. Paulista 1000, CEP 01310-100.`,
    },
    // Atendente pergunta qual dia/horário/data para reagendar ou agendar (responde com naturalidade em vez de travar)
    {
      match: () =>
        !p.isMed &&
        (p.key === 'reagendamento' || caseNorm.includes('remarcar') || caseNorm.includes('reagend')) &&
        /(qual dia|qual data|qual horario|melhor dia|melhor horario|para quando|que dia|que horas|gostaria de (re)?agendar|prefere)/.test(
          opNorm
        ),
      reply:
        /(falta|2h|2 hora|duas hora|antecedenc|taxa|cobranc|novo pagamento|custo|devido|isenc|pos-venda|pos venda|sem custo|gratis|gratuit)/.test(
          opNorm
        )
          ? 'Entendi! Pode verificar para amanhã às 10:00, por favor?'
          : 'Gostaria de remarcar para amanhã às 10:00, se tiver disponível! Mas só confirmando: não vou precisar pagar de novo por causa do horário, né?',
    },
    {
      match: () =>
        !p.isMed &&
        p.key === 'agendamento' &&
        /(qual dia|qual data|qual horario|melhor dia|melhor horario|para quando|que dia|que horas|gostaria de agendar|prefere)/.test(
          opNorm
        ),
      reply: `Prefiro para hoje às 15:00 ou amanhã de manhã se tiver! Meu nome completo é ${p.nome}, CPF 000.111.222-33 e e-mail ${p.email}.`,
    },
    // Reagendamento 2h (antes das 2h vs depois = falta / taxa / cobrança com sinônimos naturais)
    {
      match: () =>
        !p.isMed &&
        p.key === 'reagendamento' &&
        (opNorm.includes('falta') ||
          opNorm.includes('depois') ||
          opNorm.includes('menos de 2') ||
          opNorm.includes('2h') ||
          opNorm.includes('duas hora') ||
          opNorm.includes('novo pagamento') ||
          opNorm.includes('pagar de novo') ||
          opNorm.includes('cobranc') ||
          opNorm.includes('taxa') ||
          opNorm.includes('nao e possivel')),
      reply:
        'Ah, entendi como funciona a regra das 2 horas! Pode me enviar as orientações ou o link para eu regularizar e remarcar?',
    },
    {
      match: () =>
        !p.isMed &&
        !isCasePediatrico &&
        (opNorm.includes('/importante') ||
          (opNorm.includes('tolerancia') && opNorm.includes('5')) ||
          ((opNorm.includes('2 hora') || opNorm.includes('2h') || opNorm.includes('duas hora')) &&
            (opNorm.includes('reagend') || opNorm.includes('remarc') || opNorm.includes('antecedenc'))) ||
          opNorm.includes('antes das 2')),
      reply:
        p.critico || p.origem === 'Reclame Aqui'
          ? 'Tudo bem, entendi os prazos! Vocês conseguem confirmar se ficou tudo alinhado no meu atendimento?'
          : 'Combinado, tudo entendido! Muito obrigado pela orientação.',
    },
    // Câmera / Microfone / Acesso à sala (exige orientar permissão/aba anônima/celular)
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('/acesso') ||
          ((opNorm.includes('camera') || opNorm.includes('microfone')) &&
            (opNorm.includes('permiss') || opNorm.includes('autoriz') || opNorm.includes('aba anonima') || opNorm.includes('chrome') || opNorm.includes('celular')))),
      reply: 'Vou verificar as permissões de câmera e microfone aqui ou tentar pelo celular no link oficial!',
    },
    // Médico atrasado / Aguardando na sala
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('/aguarde2') ||
          opNorm.includes('/aguarde') ||
          opNorm.includes('finalizando a consulta') ||
          opNorm.includes('suporte medico')),
      reply:
        p.origem === 'Reclame Aqui'
          ? 'Tudo bem, já que acionaram o médico e estão acompanhando o atraso, aguardo mais um instante na sala!'
          : 'Tudo bem, vou continuar aguardando na sala oficial. Obrigado por verificar com o médico!',
    },
    // Queda CFM / 24 horas / Receita pendente de validação
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('/24 horas') ||
          opNorm.includes('/site fora') ||
          opNorm.includes('cfm') ||
          opNorm.includes('pendente de validacao') ||
          opNorm.includes('instabilidade')),
      reply: 'Certo! Obrigado por avisar e acompanhar o envio da minha receita assinada!',
      isClosing: true,
    },
    // Agenda Hoje vs Liberação de outra data
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('agenda abre') ||
          opNorm.includes('so hoje') ||
          opNorm.includes('lideranca') ||
          opNorm.includes('data futura')),
      reply: 'Ah, certo! Podem solicitar essa liberação para a data que eu preciso então, por favor?',
    },
    // Solicitações específicas: Associação COA, Negativa, Validade > 1 mês (exige explicação real, não só eco)
    {
      match: () =>
        !p.isMed &&
        (isCaseAssociacao || isCaseNegativa || isCaseValidade) &&
        (opNorm.includes('6 mes') ||
          opNorm.includes('180') ||
          opNorm.includes('dentro da validade') ||
          opNorm.includes('ainda vale') ||
          opNorm.includes('nova consulta') ||
          opNorm.includes('catalogo') ||
          opNorm.includes('solicitac') ||
          opNorm.includes('encaminh')),
      reply: 'Certo, ficou claro como devo seguir! Muito obrigado por esclarecer.',
      isClosing: true,
    },
    // Falta em retorno -> equipe pós-consulta vs nova cobrança
    {
      match: () =>
        !p.isMed &&
        (caseNorm.includes('retorno') ||
          caseNorm.includes('estorno') ||
          caseNorm.includes('reembolso') ||
          caseNorm.includes('pos-venda') ||
          lastPacNorm.includes('outra equipe') ||
          lastPacNorm.includes('quem faz')) &&
        (opNorm.includes('pos-vendas') ||
          opNorm.includes('pos vendas') ||
          opNorm.includes('gabriela') ||
          opNorm.includes('bianca') ||
          opNorm.includes('equipe responsavel')),
      reply: 'Perfeito! Agradeço por encaminhar meu atendimento para a equipe responsável cuidar disso.',
      isClosing: true,
    },
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('/devido') || opNorm.includes('novo pagamento')),
      reply:
        p.origem === 'Reclame Aqui'
          ? 'Recebi as orientações, mas como já abri reclamação no Reclame Aqui quero que analisem minha justificativa com prioridade!'
          : 'Certo, pode enviar as orientações ou link para eu regularizar e remarcar?',
    },
    // Links & Resoluções finais
    {
      match: () =>
        !p.isMed &&
        (opNorm.includes('link da sua consulta') ||
          opNorm.includes('link de convidado') ||
          opNorm.includes('notas fiscais') ||
          opNorm.includes('codigo de rastreio') ||
          opNorm.includes('link da receita')),
      reply: 'Recebi as informações certinho por aqui! Muito obrigado pela agilidade e clareza.',
      isClosing: true,
    },
    // Reclame Aqui: resposta empática vs resposta seca
    {
      match: () =>
        !p.isMed &&
        p.origem === 'Reclame Aqui' &&
        opNorm.length < 28,
      reply:
        'Desculpa, mas uma resposta tão curta não resolve minha reclamação no Reclame Aqui! Preciso de prazo real e explicação clara.',
    },
    {
      match: () =>
        !p.isMed &&
        p.origem === 'Reclame Aqui' &&
        (opNorm.includes('desculp') ||
          opNorm.includes('prioridade') ||
          opNorm.includes('protocolo') ||
          opNorm.includes('acompanh') ||
          opNorm.includes('solicitacao')),
      reply:
        'Obrigado pela transparência e por dar prioridade ao meu caso. Vou acompanhar o retorno por aqui antes de avaliar lá no Reclame Aqui.',
    },
  ];

  for (const item of contextualChecks) {
    const candidate = fillTemplate(item.reply, p);
    if (item.match() && pickFresh(candidate)) {
      return {
        text: candidate,
        nextIdx: idxMap,
        isLast: Boolean(item.isClosing),
      };
    }
  }

  // 3.5 Guardião de coerência: nunca agradecer/avançar se a atendente não respondeu o que foi perguntado
  const hasPendingDemand =
    lastNonEvtFrom === 'op' &&
    opNorm.length > 0 &&
    Boolean(activeQuestionText) &&
    (activeQuestionText.includes('?') ||
      /\b(exijo|nao vou|preciso|cade|quero|me explique|manda|troca|paguei|reclame aqui|estorno)\b/.test(
        lastPacNorm
      )) &&
    !/\b(muito obrigad[oa]|obrigad[oa]|perfeito|combinado|entendido|compreendi|fico no aguardo)\b/.test(
      lastPacNorm
    );

  if (hasPendingDemand) {
    const opWasScheduling =
      /(consulta foi agendada|consulta foi reagendada|agendamento confirmado|reagendamento confirmado)/.test(
        opNorm
      );
    const prefixSched = opWasScheduling
      ? 'Obrigado por avisar do agendamento! Mas '
      : 'Você ainda não respondeu o que eu perguntei — ';

    const checkTopic = (
      matchQ: boolean,
      addressed: boolean,
      q1: string,
      q2: string
    ): string | null => {
      if (!matchQ || addressed) return null;
      return pickFresh(q1) || pickFresh(q2) || q2;
    };

    const unansweredChecks: Array<string | null> = [
      checkTopic(
        /(documento|rastre)/.test(lastPacNorm),
        /(document|rg|cnh|identidade|comprovante|residencia|receita)/.test(opNorm) ||
          /(rastre|codigo|acompanh|correio|transportadora)/.test(opNorm),
        `${prefixSched}quais documentos preciso separar para a Anvisa e como acompanho o código de rastreio depois?`,
        'Ainda fiquei sem resposta sobre os documentos da Anvisa e onde acompanho o código de rastreio — pode me orientar?'
      ),
      checkTopic(
        /(anvisa|importa|demora para chegar|autoriz)/.test(lastPacNorm),
        /(anvisa|importa|autoriz|prazo|dia|semana|entreg|cheg|alfandeg|pos-venda|pos venda)/.test(
          opNorm
        ),
        `${prefixSched}sobre a importação, a Click cuida da autorização da Anvisa e quanto tempo demora para chegar?`,
        'Pode me confirmar se a Click cuida da autorização da Anvisa e qual é o prazo médio de entrega?'
      ),
      checkTopic(
        /(como.*acess|por onde.*entr|chega.*link|camera|microfone|celular ou computador)/.test(
          lastPacNorm
        ),
        /(link|sala|acess|celular|computador|navegador|chrome|camera|microfone|10 min|anonim|permiss|plataforma)/.test(
          opNorm
        ),
        `${prefixSched}por onde eu acesso a sala, quando chega o link e o que faço se câmera ou microfone bloquearem?`,
        'Ainda não me explicou por onde acesso a consulta e se funciona pelo celular ou computador — consegue confirmar?'
      ),
      checkTopic(
        /(como funciona|quanto tempo dura|flores in natura|como recebo a receita)/.test(
          lastPacNorm
        ),
        /(20 min|oleo|goma|soft|flor|in natura|receita|anvisa|email|e-mail|whatsapp|video|teleconsulta)/.test(
          opNorm
        ),
        `${prefixSched}quanto tempo dura a consulta, vocês prescrevem flores ou óleos e como recebo a receita depois?`,
        'Ainda fiquei com dúvida sobre a duração da consulta, tipo de produto e envio da receita — pode me explicar?'
      ),
      checkTopic(
        /(anamnese|formulario)/.test(lastPacNorm),
        /(anamnese|formulario|obrigatori|preench|link|app\.click|historico|medicac|alergi)/.test(
          opNorm
        ),
        `${prefixSched}onde encontro a anamnese para preencher e se ela é obrigatória antes da consulta?`,
        'Ainda não me respondeu onde preencho a anamnese e o que preciso colocar nela — pode me ajudar?'
      ),
      checkTopic(
        /(valor|preco|frasco|orcamento|parcelamento|posologia|gotas)/.test(lastPacNorm),
        /(valor|faixa|media|frasco|separad|orcamento|receita|pos-venda|pos venda|breno|parcel|medico|nao podemos|equipe)/.test(
          opNorm
        ),
        `${prefixSched}qual a faixa média de valor dos medicamentos, se a consulta inclui o frasco e como funciona o orçamento?`,
        'Ainda não obtive resposta sobre valores, orçamento ou posologia — qual equipe passa isso depois da consulta?'
      ),
      checkTopic(
        /(laudo|prontuario|relatorio|pericia)/.test(lastPacNorm),
        /(laudo|prontuario|relatorio|medico|5 dia|assin|solicit|encaminh|suporte|equipe|prazo|comprovar|relatado|finalidade|nao emitimos)/.test(
          opNorm
        ),
        `${prefixSched}vocês emitem laudo médico/prontuário com assinatura digital e qual é o prazo para entrega?`,
        'Ainda fiquei sem saber como solicitar o laudo ou prontuário e o prazo oficial — pode me confirmar?'
      ),
      checkTopic(
        /(nota fiscal|\bnf\b|45,00|5,00|duas notas|lancamentos)/.test(lastPacNorm),
        /(45|5|split|duas notas|nota|nf|medico|click|cpf|dados|emiss|encaminh)/.test(opNorm),
        `${prefixSched}por que existem dois lançamentos (R$ 45,00 e R$ 5,00) e como funciona a emissão das notas fiscais?`,
        'Ainda não me explicou como funciona a emissão da Nota Fiscal da consulta — consegue esclarecer?'
      ),
      checkTopic(
        /(trocar.*email|troca.*email|meu pai|titular|esposa|amigo|unificar|passar.*link|passar.*vaga)/.test(
          lastPacNorm
        ),
        /(cpf|titular|nome completo|seguranca|validac|email|e-mail|cadastro|nao podemos|nao e possivel|nao pode|convidado|individual|reagend)/.test(
          opNorm
        ),
        `${prefixSched}como funciona a confirmação de dados do titular para atualizar o cadastro / titularidade?`,
        'Ainda preciso de orientação sobre a troca de dados / titularidade no cadastro — como posso proceder?'
      ),
      checkTopic(
        /(acompanhante|assistir junto|validade|venceu|revalidar)/.test(lastPacNorm),
        /(convidado|acompanhante|link|validade|6 mes|180 dia|retorno|nova consulta|receita)/.test(
          opNorm
        ),
        `${prefixSched}um acompanhante pode participar da chamada e qual é a validade da receita após a emissão?`,
        'Ainda fiquei sem resposta sobre o acesso de acompanhante e o prazo de validade da receita — pode confirmar?'
      ),
      checkTopic(
        /(exame|deu erro|erro na tela)/.test(lastPacNorm),
        /(exame|3 dia|solicitac|print|erro|suporte|medico)/.test(opNorm),
        `${prefixSched}em quantos dias úteis o médico avalia o exame e onde envio o print do erro na tela?`,
        'Ainda não me orientou sobre o prazo do exame e o erro que apareceu na tela — como devo seguir?'
      ),
      checkTopic(
        !p.isMed && /(reagend|remarc|tolerancia|atrasar|2h|2 horas|falta|reclame aqui|estorno|reembolso|devolver|frasco errado|lacre)/.test(
          lastPacNorm
        ),
        /(reagend|remarc|2 hora|2h|duas hora|antes|antecedenc|prazo|falta|devido|5 min|cinco min|tolerancia|pos-venda|pos venda|gabriela|bianca|suporte|atestado|analise|isenc|taxa|custo|cobranc|gratis|gratuit|sem custo|pagar|pagamento|prioridade|protocolo|historico|estorn|troca|foto|equipe|encaminh|desculp|compens|pix|medico|agenda|qual dia|qual data|qual horario|melhor horario|para quando)/.test(
          opNorm
        ),
        `${prefixSched}como funciona a regra para o meu caso e quais são os próximos passos para resolver?`,
        'Ainda não respondeu minha dúvida sobre prazo, reagendamento ou solicitação — pode me explicar certinho?'
      ),
      checkTopic(
        !p.isMed && /(agend|horario|vaga|sexta|semana que vem|retorno|fuso|lisboa|pix|duplic|cartao|filho de 7 anos)/.test(
          lastPacNorm
        ),
        /(agend|reagend|remarc|horari|data|dia|vaga|disponiv|confirm|cpf|nome|email|e-mail|medico|pediatr|lideranca|liberac|fuso|brasilia|pix|compens|comprovante|duplic|estorn|equipe|encaminh|qual dia|qual horario|melhor horario)/.test(
          opNorm
        ),
        'Ainda fiquei sem retorno sobre o horário disponível e os dados necessários para confirmar meu agendamento — consegue verificar?',
        'Pode confirmar quais horários temos disponíveis e se precisa de mais algum dado meu para agendar?'
      ),
    ];

    const specificUnanswered = unansweredChecks.find(Boolean);
    if (specificUnanswered) {
      return {
        text: specificUnanswered,
        nextIdx: idxMap,
        isLast: false,
      };
    }

    // Checagem contextual: exige ação/orientação operacional efetiva (apenas repetir palavras da pergunta não resolve)
    const hasOperationalAction =
      /(prazo|dias|dia|horas|hora|2h|minutos|minuto|horario|data|link|equipe|encaminh|direcion|transfer|solicitac|suporte|receita|assinad|cadastro|cpf|anvisa|rastre|pagament|pagar|taxa|custo|cobranc|gratis|gratuit|sem custo|isenc|estorn|troca|reagend|remarc|agend|confirm|tolerancia|5 min|2 hora|duas hora|antecedenc|falta|devido|6 mes|180|3955|brenda|michele|lya|fanie|bianca|marcelo|breno|nao podemos|nao e possivel|nao trabalhamos|nao prescrev|obrigatori|funciona|orient|verific|conferi|checar|celular|computador|navegador|permiss|emit|nota|qual dia|qual horario|melhor dia|melhor horario)/.test(
        opNorm
      );

    if (
      (opWasScheduling && !/(agend|remarc|reagend|horari|retorno|marcar|vaga)/.test(lastPacNorm)) ||
      !hasOperationalAction
    ) {
      const generic1 = `${prefixSched}consegue me responder especificamente sobre essa dúvida acima?`;
      const generic2 = 'Ainda não ficou respondido o que perguntei acima — pode me orientar certinho sobre isso?';
      return {
        text: pickFresh(generic1) || pickFresh(generic2) || generic2,
        nextIdx: idxMap,
        isLast: false,
      };
    }
  }

  // 4. Sequência estruturada do cenário (nunca concluir/aceitar se a atendente não explicou em caso crítico)
  if (p.key === 'confirmacao' || (SCRIPT_CONF[p.sc.id || ''] && !p.sc.replies)) {
    const sc = SCRIPT_CONF[p.sc.id || ''] || SCRIPT_CONF.tranquilo;
    const key = p.fase;
    const rawPool = [
      ...(sc[key] || []),
      ...sc.pre,
      ...sc.acesso,
      ...sc.livre,
    ];
    let next = (idxMap[key] ?? -1) + 1;
    const arr = sc[key]?.length ? sc[key] : sc.livre;
    while (next < arr.length && !pickFresh(fillTemplate(arr[next], p))) {
      next += 1;
    }
    idxMap[key] = next;
    let chosen: string | null = next < arr.length ? arr[next] : null;
    if (!chosen) {
      chosen =
        rawPool.find((c) => Boolean(pickFresh(fillTemplate(c, p)))) ||
        [
          'Certo, muito obrigado pela orientação e clareza!',
          'Perfeito, ficou tudo bem explicado por aqui. Obrigado!',
          'Entendido certinho, agradeço pelo atendimento!',
        ].find((c) => Boolean(pickFresh(c))) ||
        'Perfeito, obrigado!';
    }
    return {
      text: fillTemplate(chosen, p),
      nextIdx: idxMap,
      isLast: next >= arr.length - 1,
    };
  }

  const arr = p.sc.replies || ['Certo, muito obrigado pela orientação!'];
  const awaitingExplicitConfirm =
    !p.isMed &&
    !opConfirmedAppointment &&
    (p.status === 'Aguardando agendamento' ||
      (p.key === 'agendamento' && !p.manualScheduled));
  const isPrematureAckText = (txt: string) =>
    /\b(combinado|fechado|perfeito|obrigad[oa]|pode confirmar)\b/i.test(norm(txt)) &&
    !txt.includes('?');

  let next = (idxMap.r ?? -1) + 1;
  while (
    next < arr.length &&
    (!pickFresh(fillTemplate(arr[next], p)) ||
      (awaitingExplicitConfirm && isPrematureAckText(arr[next])))
  ) {
    next += 1;
  }
  if ((p.critico || p.nivel === 'Avançado (Reciclagem)') && next >= arr.length - 1 && opNorm.length < 22) {
    const askMore = p.isMed
      ? 'Ainda não ficou claro como devo conduzir esse ponto. Pode me explicar a orientação completa?'
      : 'Ainda não entendi direito o que eu preciso fazer. Pode me explicar melhor passo a passo?';
    if (pickFresh(askMore)) {
      return { text: askMore, nextIdx: idxMap, isLast: false };
    }
  }
  if (awaitingExplicitConfirm && next >= arr.length) {
    const waitConfirm =
      'Certo! Assim que você confirmar meu horário de hoje agendado certinho você me avisa por aqui?';
    const waitFollowup =
      'Entendi, fico aguardando você confirmar que minha consulta foi agendada para hoje — já posso aguardar aqui?';
    return {
      text: pickFresh(waitConfirm) || pickFresh(waitFollowup) || waitFollowup,
      nextIdx: idxMap,
      isLast: false,
    };
  }
  idxMap.r = next;
  const freshFallbacks = p.isMed
    ? [
        'Perfeito, obrigado pelo retorno rápido!',
        'Combinado, fico no aguardo por aqui. Obrigado!',
      ]
    : p.origem === 'Reclame Aqui'
      ? [
          'Certo, fico acompanhando por aqui para confirmar que foi resolvido!',
          'Obrigado pelo retorno claro, aguardo a conclusão por aqui.',
        ]
      : [
          'Combinado, muito obrigado pela ajuda!',
          'Perfeito, ficou tudo claro. Muito obrigado pela atenção!',
          'Certo, muito obrigado!',
        ];
  const rawReply =
    next < arr.length
      ? arr[next]
      : freshFallbacks.find((f) => Boolean(pickFresh(f))) || freshFallbacks[0];
  return {
    text: fillTemplate(rawReply, p),
    nextIdx: idxMap,
    isLast: next >= arr.length - 1,
  };
}

export const PHASE_TXT: Record<string, string> = {
  agendado: 'Você recebeu a mensagem de agendamento da consulta (ainda é a véspera).',
  confirmacao: 'É o dia da consulta. Você recebeu o lembrete das 07:00 com as opções "Tudo certo para hoje!" ou "Gostaria de tirar dúvidas".',
  pre: 'Faltam cerca de 2 horas para a consulta e você recebeu as orientações de acesso.',
  acesso: 'Faltam 10 minutos ou menos; você recebeu o link de acesso à sala da consulta.',
};

export function makePerson(k: number) {
  const first = FIRST_NAMES[k % FIRST_NAMES.length];
  const last = LAST_NAMES[(k * 5 + Math.floor(k / FIRST_NAMES.length) * 3 + 2) % LAST_NAMES.length];
  const num = 101 + k;
  return {
    first,
    nome: `${first} ${last}`,
    proc: `#${String(num).padStart(5, '0')}`,
    tel: `(00) 90000-${String(num).padStart(4, '0')}`,
    medico: MEDS[k % MEDS.length],
    link: `https://sala.exemplo-ficticio.com/${(284000 + k).toString(36)}-${((k * 7919) % 4096).toString(36)}`,
    email: `${norm(first)}.${norm(last)}@exemplo-ficticio.com`,
  };
}

function makeHistory(k: number, forceEntrega?: boolean) {
  const consultas = [];
  const n = k % 3;
  for (let j = 0; j < n; j++) {
    consultas.push({
      num: `#${280100 + k * 3 + j}`,
      data: `${pad(3 + j * 9)}/${pad(((k + j) % 9) + 1)}/2026`,
      tipo: ['Consulta Médica', 'Recorrência'][(k + j) % 2],
      medico: MEDS[(k + j + 1) % MEDS.length],
      obs: 'Retorno sugerido em 30 dias. Orientações enviadas por mensagem (dado fictício).',
    });
  }
  const entregas = [];
  if (forceEntrega || k % 4 !== 0) {
    entregas.push({
      pedido: `#PED-${2040 + k}`,
      data: `${pad((k % 27) + 1)}/10/2026`,
      itens: 'Produto prescrito (item fictício)',
      status: ['Em transporte', 'Entregue', 'Separando pedido'][k % 3],
    });
  }
  if (k % 5 === 1) {
    entregas.push({
      pedido: `#PED-${1900 + k}`,
      data: '12/08/2026',
      itens: 'Produto prescrito (item fictício)',
      status: 'Entregue',
    });
  }
  return { consultas, entregas };
}

export function generatePatients(cfg: PortalConfig): PatientCase[] {
  const n = Math.max(8, Math.min(30, Number(cfg.pacientesSimulados) || 15));
  const { todayBr, todaySl, yestSl } = getTodayMeta();
  const list: PatientCase[] = [];
  let seq = 1;
  const nextId = () => `m_${seq++}`;

  const findShortcutText = (cmd: string, p: PatientCase) => {
    const item = cfg.atalhos.find((a) => a.cmd.toLowerCase() === cmd.toLowerCase());
    return fillTemplate(item ? item.texto : cmd, p);
  };

  TRAIN_DEPTS.forEach((d, di) => {
    const pool = SCENARIOS[d.key];
    const count = d.key === 'reciclagem_hard' ? pool.length : Math.max(n, pool.length);
    for (let i = 0; i < count; i++) {
      const k = di * 40 + i;
      const b = makePerson(k);
      const sc = pool[i % pool.length];
      let hora = '';
      let dataStr = todayBr;

      if (d.key === 'reagendamento') {
        const reagOffsets: Record<number, number> = {
          0: 195, // 3h15 ahead (> 2h)
          1: 75, // 1h15 ahead (< 2h, configura falta)
          2: 80, // 1h20 ahead (< 2h, Reclame Aqui)
          3: 240, // 4h ahead (> 2h)
          4: -1440, // ontem
          5: -90, // retorno perdido hoje mais cedo
          6: -65, // erro tecnico dentro dos 5 min
          7: -75, // medico atrasou hoje mais cedo
          8: -95, // falta retorno hoje mais cedo
          9: 35, // excecao < 1h
          10: 180, // 3h ahead
          11: 210, // Reclame Aqui promessa
          12: 20, // /devido em 20 min
        };
        const offsetMin = reagOffsets[i] ?? 150 + i * 20;
        const slot = addMinutesToNow(offsetMin);
        hora = slot.hora;
        dataStr = slot.dataBr;
      } else {
        const mins =
          d.key === 'andamento'
            ? 14 * 60 + i * 20
            : 8 * 60 + 10 + i * 25;
        hora = `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
        if (d.key === 'confirmacao' && i === 6) hora = '17:00';
      }

      const isAgendamentoLead = d.key === 'agendamento';
      const isReturnScenario = /recorrente|retorno|recorr[eê]ncia|mesma m[eé]dic/i.test(
        `${sc.tipo || ''} ${sc.desc || ''} ${sc.first || ''}`
      );
      const inferredTipo = isAgendamentoLead
        ? normalizeConsultationTipo(
            isReturnScenario ? 'Recorrência' : 'Primeira consulta',
            k
          )
        : normalizeConsultationTipo(
            /novo lead|primeira consulta|primeira vez/i.test(`${sc.tipo || ''} ${sc.desc}`)
              ? 'Primeira consulta'
              : /recorrente|retorno|recorrência/i.test(`${sc.tipo || ''} ${sc.desc}`)
                ? 'Recorrência'
                : TIPOS_CONSULTA[k % TIPOS_CONSULTA.length],
            k
          );

      const isMissedReag =
        d.key === 'reagendamento' && (i === 4 || i === 5 || i === 6 || i === 7 || i === 8);
      const rawStatus =
        isAgendamentoLead
          ? 'Aguardando agendamento'
          : isMissedReag
            ? 'Não realizada'
            : 'Pendente';
      const initialStatus =
        isAgendamentoLead
          ? rawStatus
          : resolveEffectiveConsultationStatus(rawStatus, dataStr, hora);

      const initialHist =
        isAgendamentoLead && !sc.entrega
          ? isReturnScenario
            ? {
                consultas: [
                  {
                    num: `#${280100 + k * 3}`,
                    data: `${pad(3 + (k % 18))}/${pad((k % 9) + 1)}/2026`,
                    tipo: 'Primeira consulta',
                    medico: b.medico,
                    obs: 'Consulta anterior concluída e registrada em prontuário.',
                  },
                ],
                entregas: [],
              }
            : { consultas: [], entregas: [] }
          : makeHistory(k, sc.entrega);

      const p: PatientCase = {
        ...b,
        id: `${d.key}${i}`,
        key: d.key,
        dept: d.key === 'solicitacoes' ? 'Chat geral' : d.nome,
        k,
        hora: isAgendamentoLead ? 'Sem agendamento' : hora,
        data: isAgendamentoLead ? 'Aguardando agendamento' : dataStr,
        tipo: inferredTipo,
        origem: sc.origem || 'WhatsApp',
        nivel: sc.nivel || 'Trainee',
        critico: Boolean(sc.critico),
        status: initialStatus,
        paymentStatus: isAgendamentoLead ? 'Paga' : undefined,
        pipeline: 'Consulta Médica',
        crm: isAgendamentoLead
          ? 'Aguardando Agendamento'
          : sc.crm || (isMissedReag ? 'Faltou' : null),
        atend: 'Em Atendimento',
        fase: 'agendado',
        ev: 0,
        sc,
        msgs: [],
        notas: [],
        opCount: 0,
        typing: false,
        unread: false,
        hist: initialHist,
        medMsgs: [],
      };

      if (d.key === 'medicos') {
        p.isMed = true;
        const prefix = FEMALE_FIRST_NAMES.has(b.first) ? 'Dra. ' : 'Dr. ';
        p.nome = `${prefix}${b.nome}`;
        p.tipo = 'Médico(a)';
      }

      if (p.key === 'confirmacao') {
        p.msgs.push({
          id: nextId(),
          from: 'sys',
          text: fillTemplate(cfg.templates.agendamento, p),
          d: yestSl,
          t: '15:12',
        });
        p.status = 'Pendente';
      }

      if (p.key === 'andamento') {
        const [hh, mm] = p.hora.split(':').map(Number);
        const mins10 = (hh * 60 + mm - 10 + 1440) % 1440;
        const t10 = `${pad(Math.floor(mins10 / 60))}:${pad(mins10 % 60)}`;

        p.msgs.push({
          id: nextId(),
          from: 'sys',
          text: fillTemplate(cfg.templates.agendamento, p),
          d: yestSl,
          t: '15:12',
        });
        p.msgs.push({ id: nextId(), from: 'pac', text: 'Tudo certo para hoje!', t: '07:05' });
        p.msgs.push({
          id: nextId(),
          from: 'op',
          text: findShortcutText('/confirmacao', p),
          label: 'Atalho /confirmacao',
          t: '07:06',
          seeded: true,
        });
        p.msgs.push({
          id: nextId(),
          from: 'api',
          text: 'Diálogo API | Lembrete 10m - Paciente iniciado por: Sistema',
          d: todaySl,
          t: t10,
        });
        p.msgs.push({
          id: nextId(),
          from: 'sys',
          text: fillTemplate(cfg.templates.acesso, p),
          d: todaySl,
          t: t10,
        });

        p.fase = 'acesso';
        p.ev = 3;
        p.crm = sc.crm || 'Em andamento';
        p.status = sc.crm || 'Em andamento';

        if (sc.id === 'nao_acessa') {
          p.msgs.push({ id: nextId(), from: 'op', text: findShortcutText('/acesso', p), label: 'Atalho /acesso', t: t10, seeded: true });
          p.msgs.push({
            id: nextId(),
            from: 'pac',
            text: 'Não estou conseguindo acessar, aparece que a câmera está bloqueada 😕',
            t: t10,
          });
        } else if (sc.id === 'atrasado_medico') {
          p.msgs.push({ id: nextId(), from: 'op', text: findShortcutText('/acesso', p), label: 'Atalho /acesso', t: t10, seeded: true });
          p.msgs.push({ id: nextId(), from: 'pac', text: 'Consegui entrar!', t: t10 });
          p.msgs.push({ id: nextId(), from: 'op', text: findShortcutText('/aguarde', p), label: 'Atalho /aguarde', t: t10, seeded: true });
          p.msgs.push({
            id: nextId(),
            from: 'pac',
            text: 'Já faz uns minutos e o médico ainda não entrou...',
            t: p.hora,
          });
        } else if (sc.id === 'faltou') {
          p.msgs.push({ id: nextId(), from: 'op', text: findShortcutText('/acesso', p), label: 'Atalho /acesso', t: t10, seeded: true });
          p.atend = 'Aberto';
        } else if (sc.id === 'quer_remarcar') {
          p.msgs.push({
            id: nextId(),
            from: 'pac',
            text: 'Oi, não vou conseguir acessar agora, dá para remarcar?',
            t: t10,
          });
        }

        const medByCrm: Record<string, string[]> = {
          'Em andamento': ['Paciente em atendimento. Finalizo em cerca de 20 minutos.'],
          Aguardando: ['Estou finalizando a consulta anterior, entro em 5 minutos.'],
          Faltou: ['O paciente não entrou na sala. Aguardei 10 minutos.'],
        };
        p.medMsgs = medByCrm[p.crm] || [];
      }

      if (p.key === 'reagendamento') {
        p.msgs.push({
          id: nextId(),
          from: 'sys',
          text: fillTemplate(cfg.templates.agendamento, p),
          d: yestSl,
          t: '10:30',
        });
      }

      if (p.key === 'confirmacao' && (i === 1 || i === 2 || i === 4 || i === 5)) {
        if (i === 2 || i === 5) {
          p.msgs.push({
            id: nextId(),
            from: 'pac',
            text: 'Olá, recebi o lembrete aqui.',
            t: '18:10',
          });
        }
        p.msgs.push({
          id: nextId(),
          from: 'pac',
          text: 'Confirmar presença!',
          t: i === 2 ? '18:12' : '18:09',
        });
        p.hora = i === 2 ? '18:12' : '18:09';
        p.unread = true;
      } else if (sc.first) {
        p.msgs.push({ id: nextId(), from: 'pac', text: fillTemplate(sc.first, p), t: nowTime() });
        if (i === 1 || i === 4) {
          p.unread = true;
        } else if (i === 2 || i === 5) {
          p.msgs.push({
            id: nextId(),
            from: 'pac',
            text: p.isMed
              ? 'Consegue verificar para mim?'
              : 'Poderia me confirmar assim que possível?',
            t: nowTime(),
          });
          p.unread = true;
        }
      } else if (i === 1 || i === 4) {
        p.unread = true;
      }

      if (d.key === 'solicitacoes' || (d.key === 'reciclagem_hard' && (i === 1 || i === 4 || i === 7 || i === 8))) {
        const solMotivoRaw = sc.tipo || 'Dúvida';
        const stMap: Record<number, 'medico' | 'concluido' | 'intervencao' | 'pendente' | 'atraso'> = {
          1: d.key === 'reciclagem_hard' ? 'intervencao' : 'atraso',
          2: 'medico',
          3: 'concluido',
          4: d.key === 'reciclagem_hard' ? 'atraso' : 'intervencao',
          6: 'pendente',
          7: 'intervencao',
          8: 'atraso',
          9: 'pendente',
          10: 'medico',
          11: 'atraso',
        };
        const st = stMap[i];
        if (st) {
          const isCpfExample = /cpf|alterar/i.test(solMotivoRaw) || (d.key === 'solicitacoes' && i === 6);
          const solMotivo = isCpfExample && d.key === 'solicitacoes' && i === 6 ? 'Incluir CPF' : solMotivoRaw;
          p.sol = {
            tipo: solMotivo,
            medico: p.medico,
            st,
            urg: Boolean(p.critico) || i === 1 || i === 4 || i === 7 || i === 8 || p.origem === 'Reclame Aqui',
            receita: `Receita #REC-${3100 + k * 2} · Mevo Saúde · cbdMD Tincture 200mg + Gummy Vibe`,
            obs: isCpfExample
              ? '<div>Boa tarde, Dr.! Tudo bem?</div><div><br></div><div>O paciente solicita a inclusão do CPF, por gentileza?</div><div><br></div><div>Obrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!</div>'
              : p.origem === 'Reclame Aqui'
                ? '<div><strong>URGENTE · Reclame Aqui:</strong> Paciente aguarda retorno imediato.</div>'
                : p.critico
                  ? '<div><strong>CASO CRÍTICO:</strong> Verificar regras do manual e histórico antes de responder.</div>'
                  : '<div>Boa tarde, Dr.! Tudo bem? O paciente solicita avaliação do pedido em anexo, por gentileza. Obrigada pelo apoio de sempre. Qualquer dúvida, fico à disposição!</div>',
            anexos: [
              { kind: 'Receita', nome: `Receita_${b.first}_Mevo.pdf`, kb: 342 },
            ],
            h: ['Solicitação criada'],
          };
          p.msgs.push({
            id: nextId(),
            from: 'evt',
            text: `Solicitação criada: ${solMotivo}`,
            t: nowTime(),
          });
        }
      }

      if (p.origem === 'Reclame Aqui' || p.critico) {
        p.unread = true;
      }

      list.push(p);
    }
  });

  return list;
}

export function generateConsultations(patients: PatientCase[]): ConsultationRow[] {
  const { today, todayKey, todaySl } = getTodayMeta();
  const rows: ConsultationRow[] = [];

  patients
    .filter((p) => p.id.startsWith('confirmacao') || (p.key === 'andamento' && p.id.startsWith('confirmacao')))
    .forEach((p) => {
      const rawSt = p.id === 'confirmacao6' || p.k % 3 === 0 ? 'Pendente' : 'Confirmada';
      rows.push({
        id: `r${p.id}`,
        pid: p.id,
        nome: p.nome,
        proc: p.proc,
        medico: p.medico,
        dateKey: todayKey,
        dataBr: todaySl,
        hora: p.hora,
        tipo: (p.tipo || 'Primeira consulta').replace(' consulta', ''),
        status: resolveEffectiveConsultationStatus(rawSt, todayKey, p.hora),
        anamnese: p.k % 4 !== 1,
      });
    });

  for (let j = 0; j < 46; j++) {
    const person = makePerson(300 + j);
    const off = (j % 6) - 2;
    const d = new Date(today);
    d.setDate(d.getDate() + off);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const mins = 8 * 60 + ((j * 35) % (12 * 60));
    let hora = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
    if (key === todayKey && hora >= '16:55' && hora <= '17:05') hora = '18:20';
    const rawStatus =
      off < 0
        ? j % 5 === 0
          ? 'Não realizada'
          : 'Realizada'
        : ['Confirmada', 'Confirmada', 'Pendente', 'Reagendada'][j % 4];
    const status = resolveEffectiveConsultationStatus(rawStatus, key, hora);
    rows.push({
      id: `f${j}`,
      pid: null,
      nome: person.nome,
      proc: `#${String(600 + j).padStart(5, '0')}`,
      medico: person.medico,
      dateKey: key,
      dataBr: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
      hora,
      tipo: ['Primeira', 'Recorrência'][j % 2],
      status,
      anamnese: j % 3 !== 2,
    });
  }

  rows.sort((a, b) => (a.dateKey + a.hora).localeCompare(b.dateKey + b.hora));
  return rows;
}

/* ---------- Programa Trainee Hard · 3 Dias (Básico → Intermediário → Avançado) ---------- */
export const TRN_MIN: Record<'d1' | 'd2' | 'd3' | 'final', number> = {
  d1: 85,
  d2: 85,
  d3: 85,
  final: 90,
};

export const TRN_MAXT: Record<'d1' | 'd2' | 'd3' | 'final', number> = {
  d1: 3,
  d2: 3,
  d3: 3,
  final: 2,
};

export const TRN_DAY_TIME_SECONDS = 15 * 60;
export const TRN_FINAL_TIME_SECONDS = 40 * 60;
export const TRN_TIME_SECONDS = TRN_FINAL_TIME_SECONDS;

const Q = (q: string, o: string[], c: number | number[], w: string): TraineeQuestionRaw => ({
  q,
  o,
  c,
  w,
});

export const TRAINEE_DAYS: TraineeDayDef[] = [
  {
    k: 'd1',
    nivel: 'Básico',
    titulo: 'Dia 1 · Nível Básico: Chat geral, Agendamento e Reagendamento',
    meta: 'Dominar o primeiro contato, abrir Negociação antes de responder, agendar com /importante e aplicar rigorosamente a regra das 2 horas.',
    subs: [
      [
        'Chat geral',
        [
          'Primeiro atendimento das dúvidas gerais. Antes de responder, abra a Negociação (consultas e entregas) para ter o contexto real.',
          'Se a dúvida é de outro setor, encaminhe pelo botão Departamento mantendo marcado como Não lido.',
          'Ao resolver: nota interna com o que foi feito e status do atendimento Resolvido.',
        ],
      ],
      [
        'Agendamento',
        [
          'Abra a Negociação para saber se é primeira consulta ou retorno (retorno prioriza o mesmo médico). Colete Nome completo, E-mail e CPF.',
          'Ofereça os horários disponíveis (link pós-pagamento só libera Hoje; outra data exige agendamento manual) e envie /importante.',
          'Registre nas notas; ao concluir o agendamento, a consulta vai direto para Consulta médica (Chat geral).',
        ],
      ],
      [
        'Reagendamento',
        [
          'Abra Atributos e Negociação para validar médico, data, horário e histórico antes de responder.',
          'Menos de 2h ou falta: aplique /devido (novo pagamento via Pix ou Cartão, aguardando confirmação no sistema). Exceções de saúde < 1h vão para análise.',
          'CRM Dashboard Fora do Horário: Recorrente mantém o médico sem custo; Novo Lead troca para outro médico no mesmo horário (pediátrico só com pediatra).',
        ],
      ],
    ],
    prat: [
      {
        id: 'd1_0',
        deptKey: 'geral',
        text: 'Chat geral: abra a Negociação (aba Entregas), responda o paciente, registre nota interna e marque Resolvido.',
        hint: 'No Simulador, filtre por "Chat geral", clique no ícone de pasta ao lado do nome, confira Entregas, responda, adicione nota e mude o status para Resolvido.',
      },
      {
        id: 'd1_1',
        deptKey: 'agendamento',
        text: 'Agendamento: simule um agendamento, envie /importante, registre nota e conclua indo para Consulta médica (Chat geral).',
        hint: 'No Simulador, filtre por "Agendamento", envie /importante, adicione nota e confira o departamento Consulta médica.',
      },
      {
        id: 'd1_2',
        deptKey: 'reagendamento',
        text: 'Reagendamento: atenda um pedido com menos de 2 horas usando /devido, registre novo horário e motivo em nota.',
        hint: 'No Simulador, filtre por "Reagendamento", envie /devido, registre nota com novo horário/motivo e finalize como Resolvido.',
      },
    ],
    pool: [
      Q(
        'No ClickChat (Chat geral), você abre uma conversa cujo último registro é um "Template meta enviado" de confirmação/lembrete, mas ao rolar para cima ("dar uma subidinha") vê que o paciente pediu cancelamento há 3 horas. Qual conduta está correta?',
        [
          'Responder apenas ao template automático mais recente com um Diálogo Favorito para limpar a fila rápido',
          'Ler do histórico mais antigo até o mais novo, tratar o pedido de cancelamento primeiro, nunca marcar como lido sem agir e deixar nota interna detalhada',
          'Marcar como Lido e aguardar o paciente responder ao template das 07:00 para confirmar se desistiu mesmo',
          'Enviar /importante direto para lembrar da regra de 2 horas antes mesmo de ler a mensagem de cancelamento',
        ],
        1,
        'O Guia do Operador exige dar uma "subidinha" antes do template e responder da mensagem mais antiga à mais nova para nunca perder um pedido de cancelamento.'
      ),
      Q(
        'Um paciente entra no Chat geral com a janela de 24h do WhatsApp encerrada e você precisa perguntar sobre um exame em PDF que ele enviou antes. O que fazer? (marque todas as corretas)',
        [
          'Enviar um diálogo de template como "INICIAL - Solicitação de Contato" em vez de digitar texto livre que pode não ser entregue',
          'Abrir solicitação para o médico avaliar o exame (prazo de 3 dias úteis) e marcar a conversa como "Solicitação Aberta"',
          'Enviar texto livre comum no WhatsApp mesmo com aviso de janela encerrada, pois anexos PDF reabrem a janela automaticamente',
          'Registrar nota interna profissional para o próximo atendente acompanhar o retorno em até 3 dias úteis',
        ],
        [0, 1, 3],
        'Janela >24h exige template (INICIAL - Solicitação de Contato); resultado de exame abre Solicitação (3 dias úteis) e marca a conversa como "Solicitação Aberta".'
      ),
      Q(
        'Um paciente pergunta no Chat geral se a Click prescreve flores in natura para vaporizar, quanto tempo dura a teleconsulta e qual a tolerância se atrasar. Qual resposta reúne todos os dados oficiais?',
        [
          'A Click prescreve flores sob justificativa, a consulta dura 30 minutos e a tolerância é de 10 minutos',
          'A Click trabalha apenas com gomas, óleos e soft gels (não flores), a consulta dura em média 20 minutos e a tolerância oficial é de 5 minutos',
          'A Click prescreve óleos e flores mediante anamnese, a consulta dura 15 minutos e não há tolerância após o horário',
          'Somente o médico decide sobre flores na consulta de 20 minutos, mas a tolerância para primeira consulta é de até 10 minutos',
        ],
        1,
        'Guia do Operador: Click não prescreve flores (apenas gomas, óleos e soft gels via importação/Anvisa), consulta ~20 min e tolerância de até 5 minutos.'
      ),
      Q(
        'Ao acessar o Pipeline de pacientes não agendados, qual o caminho exato no sistema e qual fila deve ser atacada primeiro?',
        [
          'Menu Consultas › Confirmadas › ordenar pelos mais recentes do dia',
          'Home › Acesso Rápido › Seta seguinte › Pipeline › aba Ativos › coluna "Aguardando Agendamento", priorizando os mais antigos (+4 semanas)',
          'Home › Dashboard › Arquivos › ordenar pelos pagamentos feitos nas últimas 24h',
          'ClickChat › Departamentos › Confirmação em andamento › filtrar por Status: Pendente',
        ],
        1,
        'Manual do Pipeline: Home › Acesso Rápido › Seta seguinte › Pipeline › aba Ativos › Aguardando Agendamento, priorizando +4 semanas.'
      ),
      Q(
        'Um paciente pagou a consulta ontem, clicou no link de agendamento automático hoje e reclama no chat que só aparecem horários para Hoje, sendo que ele só pode sexta-feira. Qual é a explicação e conduta correta?',
        [
          'O link pós-pagamento realmente só exibe a data do dia atual; outra data exige agendamento manual pelo time, coletando Nome completo, E-mail e CPF e verificando disponibilidade/solicitação à Liderança',
          'O paciente deve limpar o cache e abrir em aba anônima porque o link automático mostra os próximos 30 dias',
          'Agendar outra data fora do dia atual gera cobrança extra via /devido porque o link venceu',
          'Informar que a clínica só agenda consultas no próprio dia e pedir para ele retornar na sexta-feira cedo',
        ],
        0,
        'Manual do Pipeline + Agenda: o link automático exibe apenas o dia atual; outra data depende de agendamento manual (com Nome completo, E-mail e CPF) ou abertura via Liderança.'
      ),
      Q(
        'Ao concluir um agendamento manual completo no ClickChat/sistema, qual sequência garante que a consulta siga o fluxo sem perder dados nem travar na caixa errada?',
        [
          'Coletar Nome completo, E-mail e CPF → enviar /importante → salvar médico, data e horário na nota → o paciente vai direto para o departamento Consulta médica (Chat geral)',
          'Aguardar o paciente entrar na sala e só então pedir CPF para encaminhar direto para Em andamento',
          'Enviar /confirmacao imediatamente no agendamento e transferir manualmente para Solicitações',
          'Confirmar apenas o primeiro nome e telefone e manter o chat indefinidamente em Agendamento como Lido',
        ],
        0,
        'Agendamento exige Nome completo, E-mail e CPF, envio de /importante, registro de médico/data/hora em nota e ida direta para Consulta médica (Chat geral).'
      ),
      Q(
        'Um paciente mora em Portugal e pediu agendamento às 14:00 (horário dele em Lisboa). Outro paciente pagou uma consulta e quer colocar a irmã ao lado na câmera para o médico prescrever para os dois juntos. Quais regras se aplicam? (marque todas)',
        [
          'Todas as consultas e a tolerância de 5 min seguem estritamente o horário de Brasília',
          'É proibido atender dois pacientes distintos no mesmo pagamento/CPF: cada paciente exige cadastro, CPF e consulta própria',
          'Para um familiar apenas acompanhar sem prescrição própria, envia-se o Link de Convidado',
          'Pode emitir duas receitas na mesma vaga desde que a irmã envie o CPF no chat durante a chamada',
        ],
        [0, 1, 2],
        'Horário oficial de Brasília; link de convidado é apenas para acompanhante, jamais consulta dupla no mesmo pagamento/CPF.'
      ),
      Q(
        'Um paciente envia comprovante de Pix feito há 18 minutos e pressiona para receber imediatamente o horário das 14:00 antes de compensar no sistema. Qual é a regra operacional?',
        [
          'Liberar manualmente na agenda usando o comprovante em PDF e conferir o banco no fim do turno',
          'Validar a compensação/aprovação do pagamento no sistema (Negociação) antes de efetivar o novo agendamento',
          'Enviar /devido mesmo sendo primeira consulta paga por Pix para forçar validação dupla',
          'Encaminhar o comprovante direto no chat do médico para ele decidir se atende às 14h',
        ],
        1,
        'Reagendamento/Agendamento: aguardar confirmação do pagamento no sistema antes de efetivar o agendamento.'
      ),
      Q(
        'No CRM Dashboard ("Pacientes Fora do Horário do Médico"), você identifica dois casos: Caso A é um Novo Lead e Caso B é um Paciente Recorrente. Como agir corretamente em cada um?',
        [
          'Ligar imediatamente para os dois pacientes avisando que o médico faltou e enviar /devido',
          'No Novo Lead: não precisa contatar primeiro; tentar trocar para outro médico disponível no mesmo dia/horário (validando perfil/pediatria). No Recorrente: contatar o paciente, informar indisponibilidade e remarcar nova data com o mesmo médico sem novo pagamento',
          'Trocar automaticamente tanto o Novo Lead quanto o Recorrente de médico sem avisar nenhum dos dois',
          'Manter o Novo Lead com o médico indisponível e só remarcar o Recorrente mediante pagamento de taxa reduzida',
        ],
        1,
        'Manual de Reagendamento Cap. 2: Novo Lead tenta troca de médico no mesmo horário sem contato prévio; Recorrente é contatado para nova data com o mesmo médico sem cobrança.'
      ),
      Q(
        'Uma mãe pede troca/reagendamento imediato de uma consulta pediátrica hoje porque o médico pediatra fechou a agenda da tarde. O sistema mostra vaga livre com um clínico geral no mesmo horário. O que você faz?',
        [
          'Transfere para o clínico geral no mesmo horário para não perder o slot da agenda',
          'Nunca realiza troca automática sem validar perfil pediátrico: criança só pode ser direcionada a médico que realiza atendimento pediátrico',
          'Envia /devido porque o responsável recusou o clínico disponível no horário',
          'Agenda no CPF da mãe com o clínico e anota na observação que é para o filho',
        ],
        1,
        'Regra de ouro pediátrica: pacientes infantis só podem ser direcionados a médicos habilitados em pediatria, nunca por troca automática.'
      ),
      Q(
        'Compare os prazos de reagendamento solicitados pelo paciente hoje: Pedido X (1h35 antes por reunião de trabalho) vs Pedido Y (40 min antes enviando declaração médica de pronto-socorro). Qual a distinção oficial?',
        [
          'Ambos exigem /devido automático porque qualquer pedido abaixo de 2 horas não admite análise',
          'Ambos têm isenção gratuita garantida porque o limite rígido é só para falta após o horário',
          'Pedido X (>1h e <2h, sem emergência clínica) segue a regra padrão com /devido, pois ainda há chance de encaixar outro paciente; Pedido Y (<1h por saúde/emergência) permite análise de exceção sem custo (o médico recebe pelo horário reservado)',
          'Pedido X é gratuito e Pedido Y paga nova consulta porque abaixo de 1h não há exceção prevista',
        ],
        2,
        'Manual de Reagendamento p. 5: abaixo de 1h em situações de saúde/emergência cabe análise de exceção sem custo (médico recebe pela reserva); acima de 1h sem exceção segue regra padrão (/devido).'
      ),
      Q(
        'O paciente do Chat geral informa que digitou o e-mail errado no cadastro e também pede para verificar um erro de carregamento na tela. Qual combinação de procedimentos do Guia do Operador está exata? (marque todas)',
        [
          'Confirmar o dado correto com o paciente, abrir "Ver mais detalhes" ou Negociação, usar "Editar informações" e salvar',
          'Abrir reporte técnico no botão Suporte (canto inferior direito) com Título, Tipo, Descrição e Evidência (Capturar tela ou Gravar tela)',
          'Pedir para o paciente criar outro cadastro com novo CPF para corrigir o e-mail automaticamente',
          'Alterar o e-mail apenas na nota interna sem editar os detalhes do contato',
        ],
        [0, 1],
        'Cadastro se corrige em Ver mais detalhes/Negociação › Editar informações; erro técnico vai para menu Suporte com print/gravação.'
      ),
      Q(
        'Sobre notas internas no ClickChat, quais afirmações estão 100% de acordo com o Guia do Operador? (marque todas)',
        [
          'Trocar o seletor de "Whatsapp" para "Nota", escrever sem gírias com tom profissional e histórico claro',
          'É possível editar ou excluir apenas as suas próprias notas',
          'Usar "Fixar nota" em informações cruciais para mantê-la sempre visível no topo sem ser empurrada por novas anotações',
          'Qualquer operadora pode editar ou apagar notas de colegas veteranas caso encontre erro de digitação',
        ],
        [0, 1, 2],
        'Passo 6 do Guia do Operador: nota é profissional e clara, só o autor pode editar/excluir suas notas, e notas cruciais devem ser fixadas no topo.'
      ),
      Q(
        'Ao transferir um atendimento no Chat geral para outro departamento (ex.: Reagendamento), o que você precisa obrigatoriamente fazer na saída da conversa?',
        [
          'Alterar o departamento, deixar nota interna com contexto/horário do pedido e manter a conversa marcada como NÃO LIDA',
          'Alterar o departamento, marcar como Lida e mudar o status para Resolvido antes de o setor responder',
          'Transferir sem nota interna para evitar duplicidade no painel do outro setor',
          'Deixar no departamento Chat geral como Não lido e aguardar o setor de Reagendamento puxar pela busca',
        ],
        0,
        'Passo 8 + Casos Especiais #3: encaminhar para o setor adequado com nota registrada e mantendo marcado como Não lido.'
      ),
      Q(
        'Um paciente que já teve consulta anterior pede retorno hoje e quer marcar com qualquer médico mais cedo. Antes de confirmar o horário, o que deve ser priorizado na Negociação?',
        [
          'Verificar o médico da consulta anterior na aba Consultas e priorizar o retorno com o mesmo profissional antes de oferecer alternativas',
          'Agendar com o primeiro médico da fila para reduzir o tempo médio de atendimento no chat',
          'Enviar /devido por tentativa de troca de médico no mesmo dia',
          'Encaminhar para Solicitações para o médico anterior autorizar a troca por anexo',
        ],
        0,
        'Retornos devem priorizar o mesmo médico da consulta anterior para preservar continuidade clínica.'
      ),
      Q(
        'Qual é a forma correta de lidar com uma fila cheia no Chat geral quando há duas operadoras atendendo simultaneamente?',
        [
          'Filtrar Consulta Médica + Não lidos + Mais antigos; combinar divisão onde uma puxa pelos mais recentes e a outra pelos mais antigos, alinhando se aparecer outro operador visualizando o contato',
          'Ambas ordenam por mais recentes e respondem ao mesmo tempo o topo da lista',
          'Filtrar por Lidos e responder primeiro os pacientes com menos mensagens',
          'Remover o filtro de departamento e atender todos os setores misturados sem aviso',
        ],
        0,
        'Guia do Operador p. 3 e 5: filtrar Não lidos + Mais antigos, dividir pontas (mais recentes vs mais antigos) e nunca enviar duas respostas diferentes se outro operador já estiver na conversa.'
      ),
      Q(
        'Um paciente comprou no Cartão de Crédito, clicou duas vezes e alega cobrança em duplicidade exigindo agendar uma consulta agora e receber o estorno da segunda transação instantaneamente no chat. Como proceder?',
        [
          'Conferir a Negociação para validar as transações, seguir o agendamento da consulta principal (Nome, E-mail, CPF + /importante) e registrar/encaminhar a análise da cobrança duplicada na nota interna sem prometer estorno imediato no chat',
          'Agendar duas consultas em horários seguidos para aproveitar as duas cobranças',
          'Cancelar as duas transações sem verificar a Negociação e enviar /devido',
          'Informar que cartão duplicado só é analisado após a realização da primeira consulta',
        ],
        0,
        'Nunca faça estorno manual ou promessa fora do fluxo: confirme na Negociação, conclua a consulta válida e encaminhe a duplicidade documentada em nota.'
      ),
      Q(
        'Você percebe na aba "Diálogos Favoritos" que existe um diálogo pronto chamado "API | Confirmação de Agendamento Consulta". Quando você deve digitar manualmente em vez de usar os Diálogos Favoritos?',
        [
          'Sempre que preferir dar um toque pessoal, mesmo existindo diálogo favorito idêntico',
          'Somente quando nenhum diálogo padronizado atender exatamente à situação específica do paciente, mantendo sempre o tom profissional e clareza',
          'Nunca usar Diálogos Favoritos em pacientes de retorno',
          'Sempre digitar manualmente as regras de 5 minutos e 2 horas em vez de usar /importante',
        ],
        1,
        'Passo 4 do Guia do Operador: use os Diálogos Favoritos sempre que possível; só digite manualmente quando nenhum diálogo pronto atender ao caso.'
      ),
    ],
  },
  {
    k: 'd2',
    nivel: 'Intermediário',
    titulo: 'Dia 2 · Nível Intermediário: Confirmação, Suporte aos Pacientes e Médicos',
    meta: 'Conduzir a confirmação ativa (4.1 a 4.4), tratar falhas de acesso, faltas, CRM ao vivo e suporte completo aos médicos (V4 & V11).',
    subs: [
      [
        'Confirmação (4.1 a 4.4)',
        [
          'Regra de Ouro: Sem contato hoje → Ligar (nunca deixe de ligar); Resposta lenta (>3h) → Áudio; Ativo no chat → Só o template (/confirmacao).',
          'Ligação sem sucesso + janela 24h fechada → Solicitação de contato + anotação das tentativas. Antecipe sinais de falta ao Reagendamento em até 2h.',
          'Cadastro CRM/ClickChat: Nome completo, 1ª letra maiúscula, sem abreviação, CAPS LOCK ou emoji. Ao confirmar com /confirmacao, paciente continua na caixa Confirmação.',
        ],
      ],
      [
        'Suporte aos pacientes (em andamento, aguardando, faltou)',
        [
          'Fluxo 6 passos V11: -10m /conseguiu → suporte câmera/mic → no horário /lembrando → áudio → ligação + anotação no chat → avisar médico em sala.',
          'Falta 1ª consulta: nota "FALTA", /faltou, Não lido → Reagendamento. Falta Retorno: nota "FALTA", Pós-vendas → Agendamento, Resp. Gabriela Mello, Em atendimento, Não lido.',
          'Sem receita em retorno (Ver histórico CRM → "Outros - retorno"): nota "sem receita, consulta de retorno", /sem receita, Pós-vendas → Recorrência, Resp. Bianca, Em atendimento, Não lido.',
        ],
      ],
      [
        'Suporte aos médicos',
        [
          'Saudação inicial e despedida final. Proibido enviar Google Meet após min 05 (sem pedido expresso do médico) e proibido pedir acesso após min 05/06.',
          'Médico ausente: até min 05 mensagem + LIGAR; min 10 avisar Acompanhamento; 2 faltas seguidas → reportar Lya ou Fanie.',
          'Trello (A solicitar → Solicitado → Cobrado → Passado para as gestoras + Slack #receitas-pendentes). Solicitações → Brenda/Michele dentro da solicitação; Agenda/NF/Pagamentos → (21) 3955-2521.',
        ],
      ],
    ],
    prat: [
      {
        id: 'd2_0',
        deptKey: 'confirmacao',
        text: 'Confirmação: dispare os lembretes, envie /importante, confirme com /confirmacao e registre tentativa de contato em nota.',
        hint: 'Em "Consulta Médica - Confirmação", use /importante, /confirmacao, dispare os lembretes no topo do chat e salve uma nota.',
      },
      {
        id: 'd2_1',
        deptKey: 'andamento',
        text: 'Suporte aos pacientes & CRM: no CRM atenda um card Aguardando (/aguarde2) e um card Faltou (nota de falta + /faltou).',
        hint: 'Abra o CRM, acesse o Chat do paciente de um card Aguardando para enviar /aguarde2 e de um card Faltou para enviar /faltou com nota de Falta.',
      },
      {
        id: 'd2_2',
        deptKey: 'medicos',
        text: 'Suporte aos médicos: consulte o CRM, responda a um médico combinando o próximo passo e registre a nota.',
        hint: 'Filtre por "Suporte aos médicos", verifique o CRM, responda o médico no chat, adicione nota e finalize.',
      },
    ],
    pool: [
      Q(
        'Pela Regra de Ouro do Manual de Confirmação (Cap. 01), como o canal de contato deve ser escolhido conforme o comportamento do paciente no dia?',
        [
          'Sem contato hoje: enviar só template | Resposta >3h: esperar mais 2h | Ativo no chat: ligar para validar',
          'Sem contato hoje: LIGAR | Resposta lenta (>3h para retornar): enviar áudio | Ativo no chat: enviar apenas o template (/confirmacao)',
          'Em todos os cenários ligar obrigatoriamente e enviar áudio junto para garantir presença',
          'Se não respondeu às 07:00, aguardar o disparo automático das 2h antes para então tentar ligação',
        ],
        1,
        'Manual de Confirmação Cap. 01: Sem contato hoje → Ligar; Resposta lenta (>3h) → Áudio; Ativo no chat → Só o template.'
      ),
      Q(
        'Na Confirmação, após o paciente confirmar presença e você enviar /confirmacao, o que deve acontecer com o departamento do chat se ele não tiver nenhuma outra demanda?',
        [
          'Transferir manualmente na mesma hora para Consulta médica e marcar como Resolvido',
          'Manter o paciente na caixa de Confirmação; só altera o departamento se ele solicitar reagendamento ou outra informação/dúvida específica da consulta médica',
          'Encaminhar para Reagendamento como Lido para acompanhamento preventivo',
          'Mover imediatamente para Pós-vendas → Agendamento',
        ],
        1,
        'Regra operacional da Confirmação: ao enviar /confirmacao o paciente continua na caixa de Confirmação; só muda de caixa se pedir reagendamento ou assunto de outro departamento.'
      ),
      Q(
        'Quando um paciente na Confirmação traz uma pergunta sobre a consulta médica (Cap. 05 do Manual), qual é a sequência exata para não acumular no chat central?',
        [
          'Responder a pergunta clínica na hora dentro da caixa Confirmação e marcar como Não lido',
          'Mudar manualmente o departamento para o chat de "Consulta médica", enviar a solicitação de contato e marcar como LIDO (para a responsável da caixa "Consulta médica" assumir quando ele responder)',
          'Mudar para "Consulta médica", não enviar solicitação de contato e manter como Não lido',
          'Enviar /faltou e transferir para Reagendamento para que tirem a dúvida lá',
        ],
        1,
        'Manual de Confirmação Cap. 05: mudar manualmente para Consulta médica, enviar solicitação de contato e marcar como LIDO para a responsável da caixa assumir no retorno.'
      ),
      Q(
        'Um paciente na Confirmação está com o cadastro "JOÃO P. SOUZA 🌿" e não atendeu sua ligação, estando com a janela de 24h fechada. Quais ações são obrigatórias? (marque todas)',
        [
          'Corrigir o cadastro tanto no CRM quanto no ClickChat para "João Pedro Souza" (nome completo, só 1ª letra maiúscula, sem abreviação, CAPS LOCK ou emoji)',
          'Enviar solicitação de contato por causa da janela de 24h fechada',
          'Registrar em nota interna todas as tentativas de ligação e contato feitas',
          'Manter a abreviação no ClickChat e alterar apenas no CRM para não perder o vínculo do número',
        ],
        [0, 1, 2],
        'Manual de Confirmação Cap. 01 e 04: padrão de cadastro vale nos DOIS sistemas (CRM e ClickChat); ligação sem sucesso + 24h fechada exige solicitação de contato + registro das tentativas em nota.'
      ),
      Q(
        'Você percebe às 11:00 que o paciente da consulta das 13:30 dá sinais de que talvez não consiga comparecer e pode precisar reagendar. Pelo Capítulo 02 do Manual de Confirmação, qual sua responsabilidade e prazo?',
        [
          'Esperar dar 13:35 (após a tolerância de 5 min) para confirmar se ele realmente faltou antes de acionar outro setor',
          'Avisar imediatamente o subsetor de Reagendamento (prazo de 2 horas para agir e tentar reverter ou remarcar a tempo)',
          'Enviar /devido antes mesmo de ele pedir reagendamento formalmente',
          'Passar direto para a caixa de Acompanhamento sem avisar Reagendamento',
        ],
        1,
        'Cap. 02 Confirmação: antecipar sinais de possível falta/reagendamento avisando Reagendamento imediatamente no prazo de 2h.'
      ),
      Q(
        'Em "Consultas > Todas as consultas", por que uma colaboradora pode achar que não há consultas pendentes às 17:00 e como corrigir a visualização?',
        [
          'Porque a tela abre filtrada por "Status: Confirmadas" e 10 linhas; é obrigatório remover a tag "Status: Confirmadas" no X, aplicar data/horário e mudar para 50 linhas',
          'Porque consultas pendentes só aparecem no Histórico de consultas no dia seguinte',
          'Porque o sistema oculta consultas cujo link de 10 minutos ainda não foi disparado',
          'Porque é preciso filtrar por "Não realizadas" antes de abrir o calendário',
        ],
        0,
        'Na tela Todas as consultas, remova a tag padrão "Status: Confirmadas", filtre dia/hora e amplie a paginação para 50 linhas.'
      ),
      Q(
        'No Acompanhamento dos Pacientes (V11), qual é a sequência oficial dos 6 passos entre -10 minutos e o início da consulta na caixa "Consulta médica - em atendimento"?',
        [
          '-10 min: /lembrando → no horário: /faltou → ligar só se o médico reclamar',
          '-10 min: /conseguiu → suporte de câmera/microfone se houver dúvida → no horário: /lembrando → enviar áudio informando início → realizar ligação e anotar se atendeu ou não → avisar quando médico já estiver em sala',
          '-10 min: enviar link do Google Meet direto → no horário: mudar status para Aguardando antes de checar se entrou',
          '-10 min: /confirmacao → +5 min: transferir direto para Reagendamento sem ligar',
        ],
        1,
        'Manual V11 Cap. 02: /conseguiu (-10m) → suporte acesso → /lembrando (no horário) → áudio → ligação + anotação obrigatória no chat → avisar se médico em sala.'
      ),
      Q(
        'Compare os dois desfechos de falta no Acompanhamento V11: Caso A (falta na Primeira Consulta) vs Caso B (falta em Consulta de Retorno). Qual encaminhamento está exato?',
        [
          'Ambos recebem nota "FALTA", /faltou, Não lido e vão para Consulta médica - Reagendamento',
          'Caso A: nota "FALTA", /faltou, Não lido e transferir para Consulta médica - Reagendamento (Status Aberto). Caso B: nota "FALTA", Departamento Pós-vendas → Agendamento, Responsável Gabriela Mello, Status Em atendimento e marcar como Não lido',
          'Caso A vai para Gabriela Mello (Pós-vendas) e Caso B vai para Andreia (Reagendamento)',
          'Ambos vão para Pós-vendas → Recorrência com a responsável Bianca',
        ],
        1,
        'Manual V11 Cap. 04: 1ª consulta falta → /faltou + Não lido + Consulta médica - Reagendamento; Falta em Retorno → nota "FALTA" + Pós-vendas → Agendamento + Resp. Gabriela Mello + Em atendimento + Não lido.'
      ),
      Q(
        'Um paciente da Primeira Consulta tenta entrar na sala aos 8 minutos de atraso (após a tolerância de 5 min). Qual é o registro, responsável e fluxo do Capítulo 07 (V11)?',
        [
          'Abrir Google Meet imediatamente para o médico não perder a consulta',
          'Informar educadamente o encerramento do prazo, anotar "paciente acessou após o prazo de tolerância", transferir para Consulta médica → Reagendamento (Responsável: Andreia) e marcar como Não lido',
          'Anotar "FALTA" e transferir para Pós-vendas → Agendamento (Gabriela Mello) marcado como Lido',
          'Mudar para Aguardando e pedir ao médico no chat para abrir exceção e entrar após o minuto 08',
        ],
        1,
        'Manual V11 Cap. 07: informar encerramento do prazo, anotar "paciente acessou após o prazo de tolerância", transferir para Consulta médica → Reagendamento (Resp. Andreia) e marcar Não lido.'
      ),
      Q(
        'Um paciente que acabou de concluir uma consulta de RETORNO diz no chat que não recebeu receita. Como validar no CRM e qual fluxo completo seguir se não houver prescrição (Cap. 06 V11)?',
        [
          'Ir em Todas as consultas › filtrar o médico › 3 pontinhos › Ver histórico; se constar etiqueta "Outros - retorno" abaixo de Receita, anotar "sem receita, consulta de retorno", enviar /sem receita, mover para Pós-vendas → Recorrência, Responsável Bianca, Status Em atendimento e marcar como Não lido',
          'Confiar no relato do paciente e abrir imediatamente uma Solicitação Médica "Receita incompleta" com prioridade 24h',
          'Enviar /24 horas, manter em Aguardando na caixa Em atendimento e aguardar o fim do plantão',
          'Transferir direto para Reagendamento (Andreia) marcando como Lido',
        ],
        0,
        'Manual V11 Cap. 06: Todas as consultas › médico › 3 pontinhos › Ver histórico ("Outros - retorno") → nota "sem receita, consulta de retorno", /sem receita, Pós-vendas → Recorrência, Resp. Bianca, Em atendimento, Não lido.'
      ),
      Q(
        'Ao checar no chat do Acompanhamento, o médico avisa que concluiu a consulta, mas o site do CFM caiu e ele ainda não conseguiu assinar a receita. Qual conduta correta no Acompanhamento?',
        [
          'Encerrar o atendimento como Resolvido porque o médico já fez a chamada de vídeo',
          'Alterar o status para "Aguardando", enviar /24 horas ou /site fora, e em caso de grande demora inserir o paciente no Trello e deixar anotação no chat',
          'Pedir para o médico tirar foto de receita de papel carimbada e enviar pelo WhatsApp ao paciente',
          'Aplicar /sem receita e enviar direto para a Bianca (Pós-vendas → Recorrência)',
        ],
        1,
        'Manual V11 Cap. 09: Queda de sistema/CFM → status Aguardando, enviar /24 horas ou /site fora e se houver grande demora inserir no Trello com anotação no chat.'
      ),
      Q(
        'Sobre as proibições absolutas no Suporte aos Médicos (Manual V4 Cap. 05), marque TODAS as afirmações corretas:',
        [
          'Não enviar link do Google Meet após o minuto 05, a menos que o próprio médico solicite expressamente',
          'Não pedir para o médico acessar a consulta após o minuto 05/06',
          'Não insistir para o médico atender o paciente quando ele disser explicitamente que não vai conseguir',
          'Insistir no minuto 08 enviando Google Meet automático caso o paciente ameace abrir Reclame Aqui',
        ],
        [0, 1, 2],
        'Manual V4 Cap. 05: proibido enviar Meet pós-min 05 (sem pedido expresso do médico), proibido pedir acesso pós-min 05/06 e proibido insistir se o médico disser que não consegue.'
      ),
      Q(
        'Uma consulta começou às 14:00 e o médico ainda não entrou na sala. Quais ações exatas devem ser tomadas no Minuto 05, no Minuto 10 e em caso de reincidência?',
        [
          'Até min 05: mensagem perguntando se conseguirá acessar e, se não responder/entrar, LIGAR para o médico. Minuto 10: avisar o time de acompanhamento para reagendar o paciente. Em 2 consultas seguidas sem acesso: reportar imediatamente para Lya ou Fanie (Gestão)',
          'Esperar 15 minutos em silêncio e só avisar a Coordenação (Iris) ao final do turno na passagem de bastão',
          'No minuto 05 marcar o médico como ausente e enviar /faltou ao paciente para limpar a agenda',
          'No minuto 07 enviar Google Meet obrigatório ao médico e ao paciente sem ligar antes',
        ],
        0,
        'Manual V4 Cap. 06: até min 05 mensagem + LIGAR; min 10 avisar time dos pacientes p/ reagendar; 2 seguidas → reportar imediatamente Lya ou Fanie.'
      ),
      Q(
        'No Trello de receitas pendentes e checagem no CRM (Suporte aos Médicos V4 Cap. 07), qual é o fluxo exato das colunas e da verificação antes de concluir?',
        [
          'Conferir no CRM se não consta como "pendente de validação"; seguir A solicitar → Solicitado ao médico → Médico cobrado → Passado para as gestoras; ao mover para "Passado para as gestoras", avisar obrigatoriamente no Slack #receitas-pendentes marcando as gestoras; só marcar Concluído no ClickChat após confirmar que o paciente recebeu',
          'Colocar no Trello apenas quando passar de 7 dias; ao mover para Passado para as gestoras o sistema dispara Slack automático sem necessidade de aviso manual',
          'Marcar o ClickChat como Concluído assim que o médico responder no chat que vai emitir depois',
          'Pular a checagem no CRM quando o paciente confirmar que recebeu o link de pagamento da consulta',
        ],
        0,
        'Manual V4 Cap. 07: validar "pendente de validação" no CRM, seguir as 4 colunas do Trello, avisar no Slack #receitas-pendentes marcando gestoras ao escalar, e só marcar Concluído no ClickChat ao confirmar recebimento.'
      ),
      Q(
        'Um médico envia duas mensagens no chat de Suporte aos Médicos: (1) responde a dúvida clínica de uma Solicitação Médica pendente pelo WhatsApp e (2) pede bloqueio da agenda de amanhã + conferência de Nota Fiscal/repasse. Como direcionar corretamente?',
        [
          'Responder que dúvidas de Solicitações devem ser respondidas dentro da própria solicitação (nunca no chat — Carol/Brenda/Michele; hoje Brenda ou Michele) e direcionar abertura/fechamento de agenda, Nota Fiscal e pagamentos para o Time de Gestão pelo WhatsApp (21) 3955-2521',
          'Anotar a resposta da Solicitação no chat e concluir o card por ele; quanto ao bloqueio de agenda, bloquear diretamente no CRM durante o chat',
          'Mandar tudo para o canal #receitas-pendentes no Slack e pedir para aguardar 3 dias úteis',
          'Direcionar ambos os assuntos (Solicitações e Nota Fiscal) para o WhatsApp (21) 3955-2521',
        ],
        0,
        'Manual V4 Cap. 08: Solicitações sempre dentro da própria solicitação (Brenda/Michele — Carol saiu); Agenda, NF e repasses sempre para o Time de Gestão no (21) 3955-2521.'
      ),
      Q(
        'Em qual cenário durante o turno de Acompanhamento o chat do paciente deve estar com Status "Aguardando" vs "Em atendimento" vs "Aberto"?',
        [
          'Próximo do horário: Em atendimento | Em consulta ou aguardando receita/documento (inclusive queda do CFM): Aguardando | Não acessou / Falta confirmada (1ª consulta): Aberto',
          'Próximo do horário: Aberto | Em consulta: Em atendimento | Falta confirmada: Aguardando',
          'Todos os três momentos ficam em Em atendimento e só mudam para Resolvido no dia seguinte',
          'Paciente em sala fica em Aberto com nota "Consulta em andamento" até a receita ser validada',
        ],
        0,
        'Tabela oficial Cap. 05 (V11): Próximo do horário → Em atendimento; Em consulta/aguardando receita → Aguardando; Não acessou/Falta confirmada → Aberto.'
      ),
      Q(
        'Qual é a mensagem padronizada de boas-vindas e despedida no início e fim de plantão com os médicos, e como acessar o chat deles no ClickChat?',
        [
          'Acessar Departamentos › Médicos › nome do médico; iniciar apresentando-se e colocando-se à disposição no suporte e encerrar desejando descanso ("Dr., muito obrigada pela confiança! Desejo um ótimo descanso.")',
          'Acessar Apenas Consultas Agendadas e mandar bom dia somente se o médico chamar primeiro',
          'Usar o canal Consulta médica - Confirmação para falar com o médico no início do expediente',
          'Enviar /importante no chat do médico ao iniciar e ao encerrar o plantão',
        ],
        0,
        'Manual V4 Cap. 02 e 03: Departamentos › Médicos › nome do médico, com saudação padronizada no início e despedida educada ao fim do plantão.'
      ),
      Q(
        'Um paciente em "Consulta médica - em atendimento" está no computador corporativo onde a TI bloqueou câmera e microfone no minuto 04 (faltam segundos para estourar os 5 min de tolerância). O que fazer e o que NÃO fazer?',
        [
          'Orientar rapidamente /acesso (tentar permissões no navegador ou abrir o link oficial pelo celular/aba anônima dentro dos 5 min) e avisar o médico se ele estiver entrando; se estourar a tolerância de 5 min sem acesso, não pedir ao médico para aceitar pós-min 05/06 nem enviar Meet fora da regra',
          'Realizar a consulta médica inteira apenas por áudio sem câmera e sem avisar o médico',
          'Mandar link do Google Meet no minuto 06 sem consulta prévia ao médico',
          'Transferir direto para Solicitações pedindo receita sem consulta por causa do bloqueio da empresa',
        ],
        0,
        'Tentativa ágil dentro dos 5 min pelo link oficial (celular/permissões); estourando os 5 min respeita-se a proibição de Meet/acesso pós-min 05/06.'
      ),
    ],
  },
  {
    k: 'd3',
    nivel: 'Avançado',
    titulo: 'Dia 3 · Nível Avançado: Solicitações Médicas, Prazos e Auditoria de Qualidade',
    meta: 'Dominar o Guia de Solicitações Médicas (regras, motivos, COA + Catálogo, Split NF, prazos úteis, 5 colunas) e auditoria sênior.',
    subs: [
      [
        'Solicitações (5 colunas)',
        [
          'Colunas e ataque no turno: Em atraso (cobrar médico) → Intervenção (revisar retorno médico/legibilidade) → Pendente → Solicitado ao médico → Concluído.',
          'Regras: troca de medicamento e associação em regra exigem nova consulta (há casos liberados c/ COA + Catálogo técnico). Aumento só ANTES da venda; negativa médica NÃO refaz.',
          'Proibido: renovação sem consulta (fazer retorno), validade > 1 mês, troca de titularidade e unificação de receitas (salvo coordenação).',
        ],
      ],
      [
        'Rotina de turno e auditoria de qualidade',
        [
          'Prazos em dias úteis: Dúvida pós-consulta 3d úteis | Ajuste de receita 3d úteis | Prontuário/relatório 5d úteis | Prioridade 24h só com justificativa clínica real.',
          'Nota Fiscal (Split R$ 45 médico + R$ 5 Click): exigir Nome, CPF, E-mail, Endereço completo e CEP. Posologia nunca é estimada pela operadora.',
          'Passagem de turno documenta atrasos, intervenções e retornos; Concluído exige confirmação de entrega no chat do paciente.',
        ],
      ],
    ],
    prat: [
      {
        id: 'd3_0',
        deptKey: 'solicitacoes',
        text: 'Solicitações: crie uma solicitação (ou edite motivo/médico), anexe arquivo se necessário e leve até Concluído.',
        hint: 'Abra a aba Solicitações, crie ou edite um card no Drawer e avance o status até Concluído.',
      },
      {
        id: 'd3_1',
        deptKey: 'solicitacoes',
        text: 'Levantamento & Passagem de turno: revise Pendente, Intervenção e Em atraso e registre uma passagem de turno em nota.',
        hint: 'No Simulador (Solicitações), escreva uma nota interna de passagem de turno citando atrasos e pendências.',
      },
      {
        id: 'd3_2',
        deptKey: 'solicitacoes',
        text: 'Fluxo de qualidade: responda uma dúvida de posologia encaminhando como Solicitação ao médico (sem orientar dose).',
        hint: 'No Simulador (Solicitações), crie uma solicitação "Posologia e orientações" a partir do painel direito e envie ao médico.',
      },
    ],
    pool: [
      Q(
        'Pelo Guia de Solicitações Médicas (04.09) e atualização operacional atual, quais solicitações NÃO devem ser abertas sem autorização expressa da coordenação / sem consulta? (marque todas as proibidas)',
        [
          'Renovação de receita sem consulta (quando não há consulta recente, exige consulta de retorno)',
          'Aumento da validade da receita superior a 1 mês (o sistema de emissão não permite)',
          'Troca de titularidade e unificação de receitas (salvo casos específicos com liberação da coordenação)',
          'Aumento de quantidade/concentração solicitado DEPOIS da venda já concluída',
        ],
        [0, 1, 2, 3],
        'Todas as 4 são vedadas/restritas pelo Guia: aumento de quantidade é apenas ANTES da venda; renovação exige retorno; validade > 1 mês, titularidade e unificação (salvo coordenação) não se solicitam.'
      ),
      Q(
        'Um paciente pede para trocar seu óleo importado por uma Associação brasileira via Solicitação Médica sem passar por nova consulta. Qual é a regra exata e o que é obrigatório quando o caso é excepcionalmente liberado?',
        [
          'Troca de medicamento e associação sempre passam direto por solicitação bastando escrever o nome da associação nas observações',
          'Em regra, troca de medicamento e associação exigem nova consulta (há casos e casos); quando liberada no fluxo de Solicitações ("Troca para associação"), é obrigatório anexar o COA e o Catálogo técnico (além de respeitar a decisão final do médico)',
          'Troca para associação só exige o número do CPF do paciente e nenhum anexo adicional',
          'Basta usar o motivo "Trocar fabricante" que o sistema envia automaticamente o COA ao médico',
        ],
        1,
        'Troca de medicamento e associação em regra exigem nova consulta (tem casos e casos); quando aplicável em Solicitações, "Troca para associação" exige obrigatoriamente COA + Catálogo técnico.'
      ),
      Q(
        'O médico analisou uma solicitação de alteração de medicamento e registrou NEGATIVA MÉDICA. No mesmo dia, o paciente volta furioso exigindo que você reabra o pedido ou envie para outro médico aprovar. O que fazer?',
        [
          'Alterar o médico nos detalhes do card e reenviar a mesma solicitação para outro profissional',
          'Não refazer nem reabrir a solicitação após negativa médica, mesmo diante de insistência; respeitar a autonomia clínica e orientar retorno médico caso queira nova avaliação',
          'Marcar a solicitação negada como Prioridade 24h e anexar novo pedido em texto',
          'Concluir sem avisar o paciente e apagar a negativa da nota interna',
        ],
        1,
        'Guia de Solicitações p. 2 e 8: em caso de negativa médica, NUNCA refaça ou insista na solicitação, mesmo que o paciente insista.'
      ),
      Q(
        'Um paciente já pagou o orçamento ontem e hoje pede para aumentar a quantidade de frascos/concentração na receita por solicitação porque quer aproveitar o mesmo frete. Qual a regra exata?',
        [
          'Permitido abrir "Aumentar quantidade" a qualquer momento antes do envio dos Correios',
          'Atenção: alteração/aumento de quantidade só pode ser solicitada ANTES da venda; após a venda paga, não cabe solicitação de aumento',
          'Permitido somente se o paciente pedir prioridade 24h junto',
          'A operadora pode ajustar a quantidade manualmente no orçamento sem nova prescrição',
        ],
        1,
        'Regra de Atenção no Guia de Solicitações: "Alteração de quantidade — Solicite sempre ANTES da venda."'
      ),
      Q(
        'Combine corretamente os prazos oficiais em dias úteis do Cronograma de Resposta (Guia de Solicitações p. 5) e a regra da Tag de Prioridade:',
        [
          'Dúvida pós-consulta: 3 dias úteis | Ajuste de receita médica: 3 dias úteis | Envio de prontuário / relatório médico: 5 dias úteis | Tag Prioridade 24h: apenas com justificativa real',
          'Dúvida pós-consulta: 24 horas | Ajuste de receita: 5 dias úteis | Prontuário: 3 dias úteis | Prioridade 24h: usar sempre que o paciente pedir urgência',
          'Todos os motivos têm prazo fixo de 48 horas corridas incluindo sábados e domingos',
          'Ajuste de receita: 1 dia útil | Dúvida pós-consulta: 5 dias úteis | Prontuário: 7 dias úteis',
        ],
        0,
        'Prazos oficiais em dias úteis: Dúvida pós-consulta (3d), Ajuste de receita (3d), Prontuário/relatório (5d); tag 24h exige justificativa real.'
      ),
      Q(
        'Um paciente pede emissão de Nota Fiscal da consulta médica e contesta porque o valor veio dividido (R$ 45,00 médico + R$ 5,00 Click). Quais os 5 dados obrigatórios que devem constar no protocolo de Nota Fiscal em Solicitações? (marque todos)',
        [
          'Nome e CPF do paciente',
          'E-mail atualizado',
          'Endereço completo e CEP',
          'Foto do cartão de crédito usado no pagamento',
        ],
        [0, 1, 2],
        'Protocolo padronizado de Nota Fiscal (Guia de Solicitações p. 7): Paciente (Nome e CPF), E-mail, Endereço completo e CEP (além de explicar o split R$ 45 médico + R$ 5 Click).'
      ),
      Q(
        'Associe corretamente a demanda do paciente ao MOTIVO EXATO na tela "Nova solicitação" do CRM:',
        [
          'Receita sem mg/mL/assinatura → Receita incorreta | Prescrição em inglês → Dúvida | Medicação com marca específica trocada por genérico → Troca de medicamento',
          'Falta de mg/mL/assinatura/CRM → Receita incompleta | Dose/apresentação divergente → Receita incorreta | Prescrição em língua estrangeira → Traduzir receita | Prescrição genérica sem marca → Princípio ativo | Nova marca com princípio ativo equivalente → Trocar fabricante',
          'Laudo para RH → Outro | Prontuário e declarações → Encaminhamento | Troca de e-mail na receita → Ajuste de nome',
          'Inclusão de CPF na receita → Alteração cadastral (nunca usar Incluir CPF)',
        ],
        1,
        'Mapa de Motivos oficial (Guia p. 3–4): cada situação tem categoria exata (Receita incompleta vs incorreta, Traduzir receita, Princípio ativo, Trocar fabricante, Encaminhamento para laudos vs Outro para prontuário).'
      ),
      Q(
        'Um paciente solicita o envio do seu prontuário para uma perícia médica e aproveita para pedir que já corrijam o sobrenome errado na receita. Pelo modelo padronizado de Prontuário (Guia p. 6), qual detalhe importante se aplica?',
        [
          'Só incluir correção de nome e adição de CPF se o paciente solicitar expressamente, informando também o e-mail para envio do prontuário (prazo 5 dias úteis)',
          'É proibido incluir correção de nome junto com prontuário; abra sempre 3 solicitações separadas mesmo sem pedido',
          'Prontuário não precisa de e-mail porque vai impresso pelos Correios',
          'O prazo padrão de entrega de prontuário assinado é de 24 horas corridas',
        ],
        0,
        'Protocolo de Prontuário (Guia p. 6): Solicitação de envio + E-mail; incluir correção de nome e adição de CPF apenas se o paciente solicitar.'
      ),
      Q(
        'Na abertura do turno em Solicitações, você encontra: 2 cards em "Em atraso" (1 deles com justificativa clínica real marcado como urgente), 3 cards em "Intervenção" (médico devolveu) e 5 em "Pendente". Qual a ordem correta de trabalho?',
        [
          'Pendente → Solicitado ao médico → Intervenção → Em atraso',
          'Em atraso (priorizando urgentes e mais antigos, cobrando o médico e registrando) → Intervenção (revisar retorno/legibilidade e agir) → Pendente (conferir checklist e enviar aos médicos)',
          'Intervenção → Pendente → Concluído → Em atraso no fim do turno',
          'Concluir primeiro todos os Pendentes simples para reduzir o volume numérico do quadro',
        ],
        1,
        'Ordem sênior de turno: Em atraso (cobrando médico) → Intervenção (destravando retornos médicos ao paciente) → Pendente.'
      ),
      Q(
        'O médico devolveu uma solicitação para a coluna "Intervenção" com uma receita corrigida em anexo, mas a posologia está abreviada de forma ambígua que pode confundir o paciente na hora de pingar as gotas. O que fazer?',
        [
          'Traduzir com base na posologia padrão de outros óleos da mesma concentração para não atrasar o paciente',
          'Não interpretar, não estimar dose e não concluir; retornar a solicitação ao médico pedindo esclarecimento inequívoco e só entregar ao paciente após texto claro e validado',
          'Enviar o arquivo do jeito que está e orientar o paciente a ligar na farmácia caso tenha dúvida',
          'Editar o PDF da receita acrescentando o número de gotas padrão',
        ],
        1,
        'Auditoria de Intervenção: operadora jamais estima ou edita posologia; se houver ambiguidade, devolve ao médico até estar 100% claro antes de entregar.'
      ),
      Q(
        'Ao criar uma solicitação para o médico, você nota que preencheu o Motivo errado ou escolheu o Médico errado depois que o card já foi criado em Pendente. Como corrigir preservando o rastreio?',
        [
          'Excluir o card atual e criar uma solicitação nova do zero com os dados certos',
          'Abrir detalhes da solicitação (Drawer), editar Motivo ou Médico e salvar (todas as alterações ficam registradas automaticamente no histórico)',
          'Deixar com o médico errado mesmo e pedir no chat de Suporte aos Médicos para outro profissional olhar',
          'Mover direto para Concluído com a justificativa "erro de preenchimento"',
        ],
        1,
        'Nos detalhes do card é possível corrigir Motivo e Médico mantendo o histórico completo de auditoria sem apagar o protocolo.'
      ),
      Q(
        'No Suporte aos Médicos, um profissional responde no WhatsApp a dúvida de uma Solicitação Médica pendente de um paciente. Por que você não pode aceitar essa resposta pelo chat e quem é a referência em Solicitações atualmente?',
        [
          'Dúvidas de solicitações devem ser respondidas exclusivamente dentro da própria solicitação com Brenda ou Michele (Carol saiu), nunca pelo chat',
          'Pode aceitar pelo chat desde que dê print e anexe na aba Mídias; a referência é a Lya no canal #receitas-pendentes',
          'Solicitações clínicas devem ser encaminhadas para Gabriela Mello no Pós-vendas',
          'Só não pode aceitar no chat se o paciente for pediátrico; nos demais casos basta copiar e colar como nota interna',
        ],
        0,
        'Manual V4 Cap. 08 + atualização equipe: Solicitações se respondem dentro da própria solicitação (Brenda ou Michele, pois a Carol saiu), nunca no chat.'
      ),
      Q(
        'Antes de clicar e mover qualquer card de Solicitação para a coluna "Concluído", quais verificações são obrigatórias? (marque todas)',
        [
          'Confirmar no CRM que a receita não consta mais como "pendente de validação"',
          'Confirmar no ClickChat que o paciente de fato recebeu o retorno/anexo conferido (sem arquivo trocado)',
          'Registrar nota interna completa resumindo a entrega e atualizar o status do atendimento no chat',
          'Mover para Concluído imediatamente após o médico anexar o arquivo no card, antes mesmo de enviar ao paciente',
        ],
        [0, 1, 2],
        'Concluído só após validar no CRM (não pendente de validação), confirmar envio/recebimento correto pelo paciente no ClickChat e registrar nota.'
      ),
      Q(
        'Um paciente relata tontura e taquicardia após aumentar a dose por conta própria e exige no chat que você diga quantas gotas ele deve tomar hoje à noite porque não pode esperar 3 dias úteis. Qual a conduta segura?',
        [
          'Reduzir preventivamente para metade das gotas até o médico responder',
          'Não indicar nem ajustar dosagem em hipótese alguma; acolher, registrar os sintomas com detalhes claros, abrir Solicitação "Posologia e orientações" / "Dúvida" com justificativa real de prioridade e orientar busca de pronto atendimento se os sintomas persistirem/agravarem',
          'Copiar a posologia de uma receita anterior antiga sem consultar o médico',
          'Marcar como Resolvido pedindo para ele voltar ao uso normal amanhã',
        ],
        1,
        'Operadora jamais indica ou altera dose; registra sintomas, aciona médico com justificativa real de urgência e orienta cuidado médico imediato se houver risco.'
      ),
      Q(
        'No checklist final antes de enviar qualquer Solicitação Médica (Guia p. 8), quais itens precisam ser validados? (marque todos)',
        [
          'Se a solicitação é permitida e possui regra específica (ex.: aumento antes da venda, COA + catálogo em associação)',
          'Nome e CPF do paciente corretos, descrição clara/objetiva e anexos necessários incluídos (aba Anexos para nova receita)',
          'Se não é insistência em solicitação que já teve negativa médica',
          'Se a tag "Urgente 24h" foi marcada em pelo menos 80% das solicitações do dia para acelerar o SLA geral',
        ],
        [0, 1, 2],
        'Checklist de Segurança p. 8: permissão, regras específicas, Nome + CPF, anexos, descrição clara, prazo correto e zero insistência pós-negativa.'
      ),
      Q(
        'Na passagem de turno entre analistas de Solicitações, quais informações devem ser formalizadas para garantir continuidade sem furos?',
        [
          'Apenas a quantidade total de cards que foram movidos para Concluído no turno',
          'Cards em "Em atraso" já cobrados (com horário), cards em "Intervenção" pendentes de ação/validação, pacientes aguardando retorno no chat e alertas sobre prioridades reais',
          'Senhas de acesso aos painéis para agilizar o login do turno seguinte',
          'Somente os cards novos criados nos últimos 30 minutos',
        ],
        1,
        'Passagem de turno madura documenta riscos reais: atrasos cobrados, intervenções em curso, retornos aguardando envio e prioridades justificadas.'
      ),
      Q(
        'Você está auditando o atendimento de uma trainee em Solicitações. Qual das condutas abaixo configura ERRO GRAVE na auditoria interna de Brenda / Michele / Katlen / Iris?',
        [
          'Abrir solicitação com motivo "Traduzir receita" anexando a prescrição manuscrita e informando o paciente do prazo de 3 dias úteis',
          'Emitir parecer no chat garantindo ao paciente que a troca para outro medicamento sairá pela solicitação sem consulta e sem conferir se houve negativa prévia ou exigência de COA',
          'Alterar o médico responsável pelos detalhes da solicitação mantendo o histórico registrado',
          'Usar o campo "Outro" para pedido de Prontuário com e-mail atualizado e prazo de 5 dias úteis',
        ],
        1,
        'Prometer troca sem consulta/aprovação médica, ignorar negativa médica ou omitir requisitos (COA/catálogo) gera atrito médico e retrabalho grave.'
      ),
      Q(
        'Ao verificar o motivo "Ajustar nome" vs "Incluir CPF" vs "Alteração Cadastral" no Guia de Solicitações (p. 3), quando usar cada um?',
        [
          'Ajustar nome: divergência ortográfica ou nome incorreto na receita | Incluir CPF: inserção formal do CPF na receita médica | Alteração Cadastral: sexo, data de nascimento, CPF, e-mail ou endereço no cadastro',
          'Usar sempre "Outro" para qualquer ajuste de dado pessoal na receita',
          'Alteração Cadastral serve exclusivamente para trocar a titularidade da receita para outro familiar',
          'Incluir CPF só pode ser usado em receita pediátrica; adultos usam Ajustar nome',
        ],
        0,
        'Mapa de Motivos (p. 3): Ajustar nome (grafia na receita), Incluir CPF (CPF na receita) e Alteração Cadastral (sexo, nascimento, CPF, e-mail, endereço).'
      ),
    ],
  },
];

export const TRAINEE_INTEGRATED_POOL: TraineeQuestionRaw[] = [
  Q(
    'CENÁRIO CRÍTICO 1 (Reclame Aqui + Exceção <1h + Agenda Futura): Paciente com protocolo aberto no Reclame Aqui entra a 45 minutos da consulta dizendo que a mãe foi internada, exige isenção de taxa e marcação para sexta-feira da semana que vem com o mesmo médico. Qual sequência está 100% aderente aos manuais?',
    [
      'Aplicar /devido sem registrar nota, recusar sexta-feira e marcar falta antecipada por ser menos de 2h',
      'Acolher com empatia citando o protocolo, registrar justificativa de saúde/emergência (<1h permite análise de exceção sem custo, onde o médico recebe pela reserva), explicar que a agenda padrão abre só Hoje e que data futura exige solicitação de abertura à Liderança (Katlen/Stephanye/Iris), documentando tudo na nota interna',
      'Remarcar diretamente para sexta-feira no calendário porque Reclame Aqui possui isenção automática sem validação',
      'Transferir como Lido para Solicitações pedindo ao médico para abrir agenda na sexta-feira',
    ],
    1,
    'Integra acolhimento Reclame Aqui, regra <1h de saúde/emergência para análise de exceção, regra da agenda Hoje (solicitação à Liderança para data futura) e nota interna completa.'
  ),
  Q(
    'CENÁRIO CRÍTICO 2 (Falta em Retorno vs 1ª Consulta): Paciente de RETORNO não entrou nos 5 minutos de tolerância (CRM: Faltou) e pede remarcação imediata no chat ameaçando reclamar. Qual fluxo exato aplicar?',
    [
      'Anotação "FALTA", mensagem /faltou, marcar Não lido e transferir para Consulta médica - Reagendamento',
      'Anotação "FALTA", encaminhar para Departamento Pós-vendas → Agendamento, Responsável Gabriela Mello, Status Em atendimento e marcar como Não lido',
      'Anotação "paciente acessou após o prazo de tolerância", enviar /devido e transferir para Andreia como Lido',
      'Anotação "sem receita, consulta de retorno", enviar /sem receita e transferir para Bianca',
    ],
    1,
    'Manual V11 Cap. 04: Falta na consulta de RETORNO vai para Pós-vendas → Agendamento (Resp. Gabriela Mello, Em atendimento, Não lido) com anotação "FALTA".'
  ),
  Q(
    'CENÁRIO CRÍTICO 3 (Queda no Minuto 7 + Meet + Reclame Aqui): A consulta iniciou, mas aos 7 minutos o áudio travou. O paciente Reclame Aqui exige que você envie um link do Google Meet imediatamente ou quer outro médico de graça agora. Como agir?',
    [
      'Enviar imediatamente link do Google Meet no chat sem consultar o médico porque já passou de 5 minutos',
      'Respeitar a proibição de NÃO enviar Meet após o minuto 05 (a menos que o próprio médico solicite expressamente) e NÃO pedir acesso após min 05/06; checar o CRM/suporte ao médico para validar se o profissional reconecta ou solicita Meet/reagendamento sem custo por falha técnica',
      'Mandar /faltou e cobrar /devido porque o paciente saiu da sala antes dos 10 minutos',
      'Transferir para Chat geral como Resolvido informando que quedas após o minuto 6 são responsabilidade do paciente',
    ],
    1,
    'Manual V4 Cap. 05: proibido enviar Meet pós-min 05 sem pedido expresso do médico e proibido pedir acesso pós-min 05/06; valide com o suporte médico antes de qualquer redirecionamento.'
  ),
  Q(
    'CENÁRIO CRÍTICO 4 (Sem Receita no Retorno + Verificação no CRM): Paciente volta irritado após a consulta de RETORNO dizendo que o médico desligou e não chegou receita nenhuma. Qual é a verificação obrigatória no CRM e o encaminhamento exato caso se confirme ausência de receita?',
    [
      'Abrir Todas as consultas › filtrar o médico › 3 pontinhos › Ver histórico; se exibir "Receita ... / Outros - retorno", registrar nota "sem receita, consulta de retorno", enviar /sem receita e transferir para Pós-vendas → Recorrência, Responsável Bianca, Status Em atendimento, Não lido',
      'Abrir o Trello direto e mover o card para "Passado para as gestoras" avisando no #receitas-pendentes sem checar o CRM',
      'Enviar /24 horas mantendo o chat em Aguardando e abrir solicitação de "Receita incompleta" com prioridade 24h',
      'Encaminhar para Pós-vendas → Agendamento (Gabriela Mello) como Lido com anotação "FALTA"',
    ],
    0,
    'Manual V11 Cap. 06: verificar Ver histórico ("Outros - retorno") antes de acionar Pós-vendas → Recorrência (Bianca) com /sem receita e nota exata.'
  ),
  Q(
    'CENÁRIO CRÍTICO 5 (Associação + COA + Split NF R$ 45+5): Paciente pede troca de óleo para Associação sem nova consulta e exige Nota Fiscal ÚNICA de R$ 50,00 sem informar CEP. O que você precisa responder e exigir? (marque todas)',
    [
      'Explicar que troca de medicamento/associação em regra exige nova consulta (há casos e casos) e, quando excepcionalmente liberada em Solicitações, exige obrigatoriamente anexar COA e Catálogo técnico',
      'Explicar que a cobrança gera duas Notas Fiscais separadas (R$ 45,00 médico + R$ 5,00 Click)',
      'Coletar os 5 dados obrigatórios para emissão da NF em Solicitações: Nome completo, CPF, E-mail, Endereço completo e CEP',
      'Emitir uma nota única manual de R$ 50,00 pela aba Finanças antes de verificar o COA',
    ],
    [0, 1, 2],
    'Combina regra de Solicitações (associação = nova consulta na maioria dos casos / COA+Catálogo quando liberada) + Split NF (45+5) + 5 dados obrigatórios.'
  ),
  Q(
    'CENÁRIO CRÍTICO 6 (Pediátrico + Pós-tolerância + Acompanhante): Mãe de criança de 7 anos entra no chat aos 7 minutos da consulta pediátrica sem ter preenchido anamnese e pede para entrar agora com qualquer clínico adulto ou deixar a criança sozinha no tablet. Quais bloqueios de segurança você deve aplicar? (marque todas)',
    [
      'Paciente pediátrico só pode consultar com médico habilitado em pediatria (nunca troca automática para adulto)',
      'Como é menor de idade, exige responsável legal presente junto na câmera e anamnese preenchida no cadastro correto do paciente pediátrico',
      'Como passou da tolerância de 5 minutos, informar encerramento do prazo, anotar "paciente acessou após o prazo de tolerância" e encaminhar ao Reagendamento (Andreia, Não lido)',
      'Autorizar o clínico geral a atender por 10 minutos para não perder a agenda pediátrica do dia',
    ],
    [0, 1, 2],
    'Regras integradas: tolerância estrita de 5 min (acesso pós-tolerância → Andreia), pediátrico só com médico pediátrico, responsável presente e anamnese obrigatória.'
  ),
  Q(
    'CENÁRIO CRÍTICO 7 (Médico Ausente 2 Seguidas + Reporte + Agenda/NF): Um médico não entrou às 14:00 (2ª consulta seguida sem acesso após o minuto 10) e quando responde no chat às 14:15 pede bloqueio da agenda do resto da tarde + conferência de pagamento/NF. Qual sequência executa o Manual V4 sem erros?',
    [
      'Até min 05 ter ligado para o médico; no min 10 ter avisado Acompanhamento para reagendar; por serem 2 consultas seguidas, reportar imediatamente para Lya ou Fanie (Gestão dos médicos); e para bloqueio de agenda/NF/pagamentos, direcionar o médico para o Time de Gestão pelo WhatsApp (21) 3955-2521',
      'Mandar o médico responder dentro da Solicitação com a Brenda/Michele para bloquear a agenda',
      'Dar falta nos dois pacientes porque o médico comunicou imprevisto após o minuto 10',
      'Fazer o bloqueio manual da agenda pelo chat de Suporte aos Médicos e enviar o link do Meet para o terceiro paciente',
    ],
    0,
    'Manual V4 Cap. 06 e 08: 2 faltas seguidas do médico → Lya/Fanie + reagendamento sem culpa ao paciente; bloqueio de agenda e NF/pagamentos → (21) 3955-2521.'
  ),
  Q(
    'CENÁRIO CRÍTICO 8 (Negativa Médica + Aumento Pós-Venda + Titularidade): Paciente Reclame Aqui junta 3 pedidos num único chat: (1) reabrir solicitação que levou negativa médica ontem, (2) aumentar concentração de óleo de orçamento já pago e (3) passar a receita vencida há 45 dias para o nome da esposa. O que é PERMITIDO atender por solicitação?',
    [
      'Apenas o aumento de concentração, pois já pagou o orçamento e facilita o envio',
      'NENHUM dos três pedidos pode ser aberto por solicitação comum: negativa médica não se refaz, aumento é só ANTES da venda, validade > 1 mês exige retorno e troca de titularidade é proibida (salvo autorização da coordenação)',
      'Pode abrir a reavaliação com outro médico e a validade de 45 dias usando o motivo "Ajustar nome"',
      'Pode trocar a titularidade automaticamente usando o Link de Convidado da consulta anterior',
    ],
    1,
    'Todas as 3 pretensões esbarram em proibições diretas do Guia de Solicitações Médicas (p. 2).'
  ),
  Q(
    'CENÁRIO CRÍTICO 9 (Atraso Médico vs Acesso do Paciente + Reporte no Portal): Na aba Suporte aos Médicos, um médico entra com 12 minutos de atraso da consulta anterior, não encontra o paciente na sala e exige marcar falta no paciente. Paralelamente, sobe-se o report via formulário no portal. O que está correto?',
    [
      'Não aplicar falta ao paciente quando o atraso foi do médico acima da tolerância (encaminhar reagendamento sem custo); e ao subir o report no formulário do portal, as gestoras conseguem verificar automaticamente se o médico acessou ou não a consulta e se ainda falta receita',
      'Aplicar falta com custo no paciente com nota "FALTA" porque o sistema fechou a janela',
      'Além de subir o formulário no portal, obrigar a equipe de pacientes a mandar print manual de cada médico em todos os chats',
      'Pedir para o médico aguardar mais 15 minutos na sala e tentar chamar no Google Meet',
    ],
    0,
    'Atraso do médico não penaliza o paciente; além disso, os reports via formulário no portal dão visibilidade automática às gestoras sobre acesso médico e envio de receita.'
  ),
  Q(
    'CENÁRIO CRÍTICO 10 (Confirmação · Fluxo Completo): Paciente na Confirmação levou 4h para responder ao lembrete das 07:00, está com cadastro "CARLOS A. LIMA 👨", confirmou presença agora e logo em seguida perguntou se a consulta dura 20 min e se precisa levar exame. Qual sequência respeita TODOS os manuais?',
    [
      'Por resposta >3h usar áudio se precisar reaproximar; corrigir cadastro nos DOIS sistemas (CRM e ClickChat) para "Carlos Alberto Lima"; como trouxe dúvida sobre a consulta médica, mudar manualmente para Consulta médica, enviar solicitação de contato e marcar como Lido (ao contrário de quando só confirma com /confirmacao, em que continua na caixa Confirmação)',
      'Apenas enviar /confirmacao e transferir para Em andamento marcado como Não lido',
      'Corrigir apenas no ClickChat e deixar "CARLOS A. LIMA" no CRM para não perder a negociação',
      'Enviar /importante, responder sobre os 20 min e marcar como Resolvido mantendo na caixa Confirmação',
    ],
    0,
    'Manual de Confirmação Cap. 01, 04 e 05: resposta lenta >3h → áudio; cadastro sem abreviação/CAPS/emoji no CRM+ClickChat; apenas confirmar mantém na caixa, mas dúvida sobre consulta médica muda manualmente para Consulta médica + solicitação de contato + Lido.'
  ),
  Q(
    'CENÁRIO CRÍTICO 11 (Trello + Slack #receitas-pendentes + CRM): Você assume o turno no Suporte aos Médicos e encontra 3 pacientes esperando receita há dias, com os cards no Trello ainda em "Médico cobrado" sem resposta do médico e no CRM constando "pendente de validação". Como agir?',
    [
      'Mover direto os cards no ClickChat para Concluído porque a cobrança já foi feita no Trello anteriormente',
      'Mover os cards no Trello para "Passado para as gestoras", avisar obrigatoriamente no canal do Slack #receitas-pendentes marcando as gestoras, monitorar a validação no CRM (não concluir enquanto constar "pendente de validação") e só marcar Concluído no ClickChat após confirmar que o paciente recebeu',
      'Enviar /sem receita para todos os pacientes no chat e transferir para a Bianca sem passar às gestoras',
      'Apagar os cards de "Médico cobrado" e abrir novas solicitações de "Alterar receita" para outro médico',
    ],
    1,
    'Manual V4 Cap. 07: Trello "Médico cobrado" → "Passado para as gestoras" + aviso obrigatório no Slack #receitas-pendentes marcando gestoras + checagem de validação no CRM antes de Concluído no ClickChat.'
  ),
  Q(
    'CENÁRIO CRÍTICO 12 (Intervenção + Posologia + Prioridade 24h): Em Solicitações, um card devolvido pelo médico para "Intervenção" traz receita corrigida, mas com posologia escrita de forma confusa; ao mesmo tempo o paciente pede Prioridade 24h porque vai viajar a lazer amanhã. Qual decisão integra o Guia p. 5 e p. 8?',
    [
      'Traduzir a posologia estimando gotas padrão, marcar Prioridade 24h para atender antes da viagem e concluir',
      'Não aplicar Prioridade 24h sem justificativa clínica real (viagem a lazer não configura prioridade); não interpretar nem entregar posologia confusa; devolver ao médico para esclarecimento legível e só entregar ao paciente com nota antes de mover para Concluído',
      'Manter a prioridade 24h e pedir ao paciente para confirmar a dose com o médico na próxima renovação',
      'Mover para Em atraso imediatamente para pressionar o médico em 2 horas',
    ],
    1,
    'Prioridade 24h exige justificativa clínica real; Intervenção exige revisão completa de legibilidade antes de entregar ao paciente e concluir.'
  ),
  Q(
    'CENÁRIO CRÍTICO 13 (Queda CFM + Acompanhamento + Solicitações): No Acompanhamento (15:25), médico avisa que terminou a consulta mas o portal do CFM caiu ao assinar a receita. O paciente já abriu o chat cobrando a receita e ameaçando cancelar. Qual conduta está correta?',
    [
      'Mudar o status do atendimento para "Aguardando", enviar /24 horas ou /site fora explicando a instabilidade do CFM, inserir no Trello se houver grande demora e registrar nota interna detalhada',
      'Enviar /sem receita e mover imediatamente para Pós-vendas → Recorrência (Bianca)',
      'Marcar como Resolvido porque a consulta em vídeo ocorreu normalmente dentro dos 20 min',
      'Pedir para o médico enviar foto de receita sem assinatura digital para não atrasar o paciente',
    ],
    0,
    'Manual V11 Cap. 09: Queda do CFM → status Aguardando, enviar /24 horas ou /site fora, Trello se houver grande demora + anotação no chat.'
  ),
  Q(
    'CENÁRIO CRÍTICO 14 (Pipe + Cadastro + Consulta Médica): Paciente pendente há +4 semanas no Pipeline ("Aguardando Agendamento") responde hoje às 10:00 querendo agendar consulta para amanhã às 19:00. Quais passos completos fecham o fluxo do Pipe ao departamento final?',
    [
      'Validar pagamento aprovado e se é 1ª consulta ou retorno; esclarecer que o link automático só mostra Hoje e fazer agendamento manual coletando Nome completo, E-mail e CPF; enviar /importante; registrar médico, data e hora na nota interna e concluir indo para Consulta médica (Chat geral)',
      'Mandar o link automático de novo sem validar pagamento e deixar em Agendamento como Lido',
      'Enviar /confirmacao imediato para o dia seguinte e transferir direto para Suporte aos médicos',
      'Agendar sem coletar CPF porque o Pipeline já puxa o telefone do WhatsApp',
    ],
    0,
    'Pipeline + Agendamento: confirmar pagamento e tipo, coletar Nome/E-mail/CPF para agendamento manual de outra data, /importante, nota com médico/data/hora e ida direta para Consulta médica.'
  ),
  Q(
    'CENÁRIO CRÍTICO 15 (Resultado de Exame + Solicitação Médica + Prazo): Paciente envia um arquivo PDF de exame no chat e quer saber se pode aumentar as gotas do óleo enquanto o médico não olha. Qual sequência segue o Guia do Operador e o Guia de Solicitações?',
    [
      'Nunca orientar dose; abrir Solicitação ao médico anexando o PDF (com Nome e CPF), informar prazo oficial de 3 dias úteis e marcar a conversa como "Solicitação Aberta"',
      'Orientar manter a mesma dose por 5 dias úteis e encerrar a conversa como Resolvido',
      'Enviar o PDF no chat de Suporte aos Médicos pedindo resposta rápida em 2 horas',
      'Transferir para Pós-vendas → Recorrência (Bianca) com o atalho /sem receita',
    ],
    0,
    'Guia do Operador #7 + Solicitações: exame vai por Solicitação ao médico (3 dias úteis), conversa marcada como "Solicitação Aberta" e jamais se orienta dose no chat.'
  ),
  Q(
    'CENÁRIO CRÍTICO 16 (CRM "Médico na sala · paciente saiu" + Tolerância): Às 15:03 (consulta das 15:00), você abre o CRM e vê o paciente com etiqueta indicando que o médico está na sala, mas a conexão do paciente caiu no minuto 03. Ao mesmo tempo o médico pergunta no chat se já pode encerrar com falta. Qual decisão evita erro grave?',
    [
      'Autorizar o médico a encerrar imediatamente porque o paciente desconectou',
      'Pedir ao médico para aguardar completar os 5 minutos de tolerância enquanto você realiza contato/ligação com o paciente e envia /acesso orientando reconexão imediata pelo link oficial',
      'Enviar link do Google Meet automaticamente sem aguardar os 5 minutos nem perguntar ao médico',
      'Anotar "paciente acessou após o prazo de tolerância" e já transferir para a Andreia no minuto 03',
    ],
    1,
    'Dentro dos 5 minutos de tolerância a equipe atua com máxima agilidade (ligação + /acesso + alinhamento com médico), evitando falta indevida antes do fim da janela.'
  ),
  Q(
    'CENÁRIO CRÍTICO 17 (Unificação + Prontuário + Estorno/Flores): Paciente realizou a consulta, o médico não prescreveu flores in natura e agora o paciente exige no chat: (a) reembolso imediato no Pix pelo atendimento, (b) unificar duas contas antigas e (c) envio do prontuário em 24h. O que você esclarece?',
    [
      'Click não prescreve flores (somente óleos, gomas e soft gels); estorno segue fluxo formal da gestão mediante registro em nota; unificação de contas/receitas é proibida salvo liberação da coordenação; prontuário possui prazo padrão de 5 dias úteis mediante solicitação com e-mail atualizado',
      'Realizar estorno no chat, unificar as contas na hora em "Editar informações" e garantir prontuário em 24h',
      'Abrir solicitação "Troca de medicamento" pedindo para outro médico prescrever flores in natura em 3 dias úteis',
      'Enviar /devido para compensar a consulta realizada e arquivar a conversa',
    ],
    0,
    'Reúne todas as travas dos manuais: proibição de flores, unificação bloqueada salvo coordenação, prontuário = 5 dias úteis e estorno nunca feito manualmente fora do fluxo.'
  ),
  Q(
    'CENÁRIO CRÍTICO 18 (Dúvida Pós-Consulta vs Ajuste de Receita vs Solicitações): Sobre os canais de resposta e prazos de Solicitações Médicas, quais afirmações estão rigorosamente corretas? (marque todas)',
    [
      'Médicos devem responder dúvidas de Solicitações dentro da própria solicitação com Brenda ou Michele — nunca no WhatsApp',
      'Dúvidas pós-consulta e Ajustes de receita têm prazo padrão de 3 dias úteis',
      'Inclusão de CPF tem motivo próprio ("Incluir CPF") diferente de "Ajustar nome" (grafia incorreta)',
      'Receitas com validade vencida há 35 dias podem ser revalidadas pelo motivo "Renovação de receita" sem nova consulta',
    ],
    [0, 1, 2],
    'Manual V4 + Guia de Solicitações: resposta dentro da solicitação (Brenda/Michele), 3 dias úteis para dúvida/ajuste, motivo específico para CPF vs Nome, e renovação sem consulta é proibida.'
  ),
  Q(
    'CENÁRIO CRÍTICO 19 (Bug em Tempo Real no ClickChat): No meio de um atendimento crítico, a tela do ClickChat congela e não carrega os botões de Departamento/Nota. Como reportar corretamente pelo Passo 9 do Guia do Operador?',
    [
      'Apenas avisar no grupo informal e reiniciar o computador sem registrar evidência',
      'Acessar o menu Suporte no canto inferior direito do ClickChat, preencher Título, Tipo de Reporte, Descrição detalhada do que fazia no momento e anexar Evidências usando "Capturar tela" ou "Gravar tela"',
      'Enviar o erro no WhatsApp (21) 3955-2521 junto com as dúvidas financeiras dos médicos',
      'Abrir uma Solicitação Médica no motivo "Outro" relatando o travamento da tela',
    ],
    1,
    'Guia do Operador Passo 9: botão Suporte (canto inferior direito) com Título, Tipo, Descrição e Evidência em tela (Captura/Gravação).'
  ),
  Q(
    'CENÁRIO CRÍTICO 20 (Auditoria Completa de Encerramento): Antes de encerrar o expediente em qualquer dos 7 subsetores da ClickCannabis, quais condutas garantem nota máxima na auditoria? (marque todas)',
    [
      'Nunca marcar como Lido sem responder ou tomar ação concreta, e manter chats encaminhados como Não lido (exceto fluxo específico de Consulta médica pós-solicitação na Confirmação)',
      'Registrar notas internas claras com horário, canal, tentativas e desfecho (fixando notas cruciais no topo)',
      'Validar no CRM e Negociação o histórico real antes de responder qualquer prazo, pagamento ou falta',
      'Concluir cards de Solicitação e chats de pacientes com "Resolvido." genérico para reduzir o tempo médio de fila',
    ],
    [0, 1, 2],
    'Auditoria ClickCannabis reprova notas genéricas ou falta de conferência no CRM/Negociação; exige rigor técnico, registro completo e marcação correta de leitura.'
  ),
];

export const TRILHA_STAGES: TrilhaStage[] = [
  {
    id: 'e1',
    t: 'Dia 1 · Boas-vindas e Regras de Ouro',
    d: 'Conhecer o setor, as normas de atendimento e as ferramentas operacionais.',
    items: [
      ['e1a', 'Revisar os fundamentos de atendimento e jornada do paciente', ''],
      ['e1b', 'Memorizar as regras de tolerância (5 min) e reagendamento (2h)', ''],
      ['e1c', 'Conhecer o fluxo entre Simulador, Consultas, CRM e Solicitações', ''],
      ['e1d', 'Validar acesso e comandos rápidos (/) no Simulador de IA', ''],
      ['e1e', 'Alinhar horários de entrada, pausa e passagem de turno com a liderança', ''],
    ],
    quiz: [
      [
        'Qual é o fluxo ideal de ponta a ponta?',
        [
          'Pagamento e agendamento no mesmo dia',
          'Pagamento, agendamento, consulta, importação e rastreio organizados sem ruído',
          'Consulta em até 7 dias',
          'Receita em até 48h',
        ],
        1,
      ],
      [
        'O paciente pergunta se o tratamento vai funcionar. O que fazer?',
        [
          'Garantir melhora rápida',
          'Explicar que o médico avaliará o caso na consulta e que a equipe acompanha a jornada',
          'Indicar uma dose inicial',
          'Dizer que não sabe',
        ],
        1,
      ],
      [
        'Um paciente relata crise aguda ou risco imediato. O que fazer?',
        [
          'Encerrar o atendimento',
          'Acolher, seguir o protocolo de urgência e acionar imediatamente a coordenação',
          'Enviar mensagem pronta e sair',
          'Pedir para retornar amanhã',
        ],
        1,
      ],
    ],
  },
  {
    id: 'e2',
    t: 'Dia 1 e 2 · Jornada e Ferramentas',
    d: 'Dominar o histórico em Negociação, CRM, Consultas e atalhos.',
    items: [
      ['e2a', 'Estudar a jornada: agendamento → lembrete véspera → 07:00 → 2h → 10 min → consulta', ''],
      ['e2b', 'Abrir a Negociação (Consultas e Entregas) antes de responder dúvidas', ''],
      ['e2c', 'Executar o passo a passo guiado de Agendamento e Chat geral', ''],
      ['e2d', 'Localizar consultas pendentes na tela Todas as Consultas sem o filtro padrão', ''],
      ['e2e', 'Praticar respostas com o Simulador de IA em múltiplos cenários', ''],
    ],
    quiz: [
      [
        'Quando o link da sala chega automaticamente para o paciente?',
        ['1 hora antes', '10 minutos antes', 'Na véspera', 'Só depois que o médico entra'],
        1,
      ],
      [
        'Onde fica o botão para abrir o histórico de Consultas e Entregas do paciente?',
        ['No Trello', 'No botão Abrir negociação (ícone de pasta) no chat', 'No Slack', 'Apenas no financeiro'],
        1,
      ],
      [
        'O retorno médico deve ser agendado preferencialmente com…',
        ['Qualquer médico livre', 'O mesmo médico da consulta anterior', 'Um médico aleatório', 'O primeiro horário da lista'],
        1,
      ],
    ],
  },
  {
    id: 'e3',
    t: 'Dia 2 · Normas na Prática e Crises',
    d: 'Reagendamento, cobrança, notas internas e conduta em atrasos.',
    items: [
      ['e3a', 'Aplicar a regra das 2 horas com /devido quando aplicável', ''],
      ['e3b', 'Registrar notas internas completas (data, hora, tentativas de contato e motivo)', ''],
      ['e3c', 'Conduzir confirmação ativa (etapas 4.1 a 4.4)', ''],
      ['e3d', 'Tratar bloqueio de câmera/microfone (/acesso) e atraso médico (/aguarde2)', ''],
    ],
    quiz: [
      [
        'Qual destes casos é reagendamento SEM custo?',
        [
          'Paciente faltou sem avisar',
          'Paciente avisou com 3 horas de antecedência',
          'Pedido 30 minutos antes',
          'Falta não justificada após o horário',
        ],
        1,
      ],
      [
        'Qual anotação interna segue o padrão corporativo?',
        [
          '“Deve ter esquecido.”',
          '“Paciente não compareceu à consulta das 10h. Tentativas de contato sem sucesso. Enviado /faltou.”',
          '“Faltou de novo.”',
          '“Não quis vir.”',
        ],
        1,
      ],
    ],
  },
  {
    id: 'e4',
    t: 'Dia 3 · Todos os Subsetores e Solicitações',
    d: 'Integrar todos os 7 subsetores, Kanban de Solicitações e passagem de turno.',
    items: [
      ['e4a', 'Executar os 6 roteiros guiados em Passo a Passo dos Subsetores', ''],
      ['e4b', 'Criar e editar solicitações médicas respeitando os campos obrigatórios', ''],
      ['e4c', 'Fazer levantamento das filas Pendente, Intervenção e Em atraso', ''],
      ['e4d', 'Concluir as provas diárias (80%+) e a Prova Final Hard (90%+)', ''],
    ],
    quiz: [
      [
        'Na tela de CRM, qual coluna exige intervenção imediata de acesso ou espera?',
        ['Concluídas', 'Aguardando e Em andamento', 'Arquivadas', 'Nenhuma'],
        1,
      ],
      [
        'O médico não entrou na sala e o paciente aguarda dentro da tolerância. O correto é:',
        [
          'Enviar /faltou para o paciente',
          'Enviar /aguarde2 ao paciente e alinhar com o médico no suporte',
          'Dizer que a culpa é da conexão do paciente',
          'Encerrar o chat como Resolvido',
        ],
        1,
      ],
    ],
  },
];

export interface AdminAccountDef {
  id: 'stephanye' | 'andreia' | 'iris' | 'kat';
  label: string;
  role: string;
  aliases: string[];
  emails: string[];
}

export const ADMIN_DIRECTORY: AdminAccountDef[] = [
  {
    id: 'stephanye',
    label: 'Stephanye (Smary)',
    role: 'Liderança em Treinamento · ADM',
    aliases: ['smary', 'stephanye', 'stephanye mary'],
    emails: ['smary@clickcannabis.com', 'stephanye@clickcannabis.com'],
  },
  {
    id: 'andreia',
    label: 'Andréia',
    role: 'Treinadora · ADM',
    aliases: ['andreia'],
    emails: ['andreia@clickcannabis.com'],
  },
  {
    id: 'iris',
    label: 'Iris',
    role: 'Coordenadora · ADM',
    aliases: ['iris'],
    emails: ['iris@clickcannabis.com'],
  },
  {
    id: 'kat',
    label: 'Kat (Katlen Pfeifer)',
    role: 'Liderança · ADM',
    aliases: ['kat', 'katlen', 'katlen pfeifer'],
    emails: ['kat@clickcannabis.com', 'katlen@clickcannabis.com', 'kpfeifer@clickcannabis.com'],
  },
];

export function isAdminCollaboratorName(raw: string): boolean {
  const n = norm(raw);
  if (!n) return false;
  const first = n.split(/\s+/)[0] || '';
  return ADMIN_DIRECTORY.some((adm) =>
    adm.aliases.some((alias) => n === alias || first === alias || n.startsWith(`${alias} `))
  );
}

export function resolveAdminFromGoogle(profile: {
  displayName?: string;
  email?: string;
}): AdminAccountDef | null {
  const email = (profile.email || '').trim().toLowerCase();
  const n = norm(profile.displayName || '');
  const first = n.split(/\s+/)[0] || '';
  const emailLocal = norm(email.split('@')[0] || '');

  for (const adm of ADMIN_DIRECTORY) {
    if (email && adm.emails.includes(email)) return adm;
    if (
      adm.aliases.some(
        (alias) =>
          (n && (n === alias || first === alias || n.startsWith(`${alias} `))) ||
          (emailLocal && (emailLocal === alias || emailLocal.startsWith(alias)))
      )
    ) {
      return adm;
    }
  }
  return null;
}

export const EQUIPE: TeamMember[] = [
  { apelido: 'Ana', nome: 'Ana Gabriela Garcia', email: 'agarcia@clickcannabis.com', subsetor: 'Auditoria' },
  { apelido: 'Michele', nome: 'Michele Xavier', email: 'mxavier@clickcannabis.com', subsetor: 'Auditoria' },
  { apelido: 'Brenda', nome: 'Brenda Miranda', email: 'bmiranda@clickcannabis.com', subsetor: 'Auditoria' },
  { apelido: 'Simone', nome: 'Simone Xavier', email: 'sxavier@clickcannabis.com', subsetor: 'Chat geral' },
  { apelido: 'Karol Nani', nome: 'Karolyne Nani de Souza', email: 'ksouza@clickcannabis.com', subsetor: 'Chat geral' },
  { apelido: 'Julyana', nome: 'Julyana Oliveira', email: 'juoliveira@clickcannabis.com', subsetor: 'Confirmação' },
  { apelido: 'Bel', nome: 'Isabel Bach', email: 'ibach@clickcannabis.com', subsetor: 'Confirmação' },
  { apelido: 'Rayssa', nome: 'Rayssa Silva Dimar', email: 'rdimar@clickcannabis.com', subsetor: 'Confirmação' },
  { apelido: 'Aninha', nome: 'Aninha', email: '', subsetor: 'Confirmação' },
  { apelido: 'Carla', nome: 'Carla Costa', email: 'ccosta@clickcannabis.com', subsetor: 'Suporte aos pacientes' },
  { apelido: 'Caca', nome: 'Caroline Schwantes Machado', email: 'cmachado@clickcannabis.com', subsetor: 'Suporte aos pacientes' },
  { apelido: 'Jamily', nome: 'Jamily Rodrigues', email: 'jrodrigues@clickcannabis.com', subsetor: 'Suporte aos pacientes' },
  { apelido: 'Luanna', nome: 'Luanna Pinheiro do Carmo', email: 'lpinheiro@clickcannabis.com', subsetor: 'Suporte aos pacientes' },
  { apelido: 'Yasmin', nome: 'Yasmin de Oliveira Telles Souza', email: 'ytelles@clickcannabis.com', subsetor: 'Suporte aos pacientes' },
  { apelido: 'Maju', nome: 'Maria Julia Máximo Pescarolli', email: 'mpescarolli@clickcannabis.com', subsetor: 'Suporte aos médicos' },
  { apelido: 'Tuany', nome: 'Tuany Felipe', email: 'tfelipe@clickcannabis.com', subsetor: 'Suporte aos médicos' },
  { apelido: 'Greicy', nome: 'Greicy Kelly Oliveira Quintela', email: 'gquintela@clickcannabis.com', subsetor: 'Agendamento e reagendamento' },
  { apelido: 'Naiara', nome: 'Naiara Santos', email: 'nasantos@clickcannabis.com', subsetor: 'Agendamento e reagendamento' },
];

export const TR_DIAS: Array<[string, string, string[]]> = [
  ['Segunda-feira', 'Chat geral + Agendamento', ['Chat geral', 'Agendamento']],
  ['Terça-feira', 'Reagendamento', ['Reagendamento']],
  ['Quarta-feira', 'Confirmação', ['Confirmação']],
  ['Quinta-feira', 'Suporte aos pacientes + Suporte aos médicos', ['Suporte aos pacientes', 'Suporte aos médicos']],
  ['Sexta-feira', 'Solicitação', ['Solicitação']],
];

export const TR_SUBS = [
  'Chat geral',
  'Agendamento',
  'Reagendamento',
  'Confirmação',
  'Suporte aos pacientes',
  'Suporte aos médicos',
  'Solicitação',
];

export const TR_HOL: Record<string, string> = {
  '2026-11-20': 'Feriado',
  '2026-12-24': 'Véspera de Natal',
  '2026-12-25': 'Natal',
  '2026-12-31': 'Véspera de Ano-Novo',
  '2027-01-01': 'Ano-Novo',
};

export const TR_NIV = ['', 'Precisa reforçar', 'Em desenvolvimento', 'Domina'];

export function EMPTY_TRAINEE_PROGRESS(): TraineeProgressStore {
  return {
    prac: {},
    best: {},
    tries: {},
    date: {},
    simSignals: {},
    aiCasesEvaluated: 0,
    aiCasesApproved: 0,
  };
}

export function canonicalPersonKey(raw: string): string {
  const n = norm(raw);
  for (const m of EQUIPE) {
    const mn = norm(m.nome);
    const ma = norm(m.apelido);
    const first = mn.split(' ')[0];
    if (
      n === mn ||
      n === ma ||
      (first && n === first) ||
      mn.startsWith(`${n} `) ||
      (ma && n === `${first} ${ma}`)
    ) {
      return mn;
    }
  }
  return n;
}

export function getCollaboratorList(cfg: PortalConfig): string[] {
  const removed = new Set(
    (cfg.removedCollaborators || []).map((n) => canonicalPersonKey(n)).filter(Boolean)
  );
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (n: string) => {
    const clean = n.trim();
    if (!clean || isAdminCollaboratorName(clean)) return;
    const key = canonicalPersonKey(clean);
    if (removed.has(key) || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  cfg.treinoOrdem.forEach(push);
  EQUIPE.forEach((m) => push(m.nome));
  return out;
}

export function getDepartmentAssignees(
  dept: string,
  cfg: PortalConfig,
  activeTesterName?: string | null
): { options: string[]; defaultAssignee: string } {
  const dk = deptKey(dept);
  if (dk === 'documentacao') {
    return { options: ['Marcelo'], defaultAssignee: 'Marcelo' };
  }
  if (dk === 'pos_venda') {
    return { options: ['Bianca'], defaultAssignee: 'Bianca' };
  }
  if (dk === 'receita_orcamento') {
    return { options: ['Breno'], defaultAssignee: 'Breno' };
  }

  const seen = new Set<string>();
  const girlsAndTester: string[] = [];
  const addOption = (raw?: string | null) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = norm(clean);
    if (seen.has(key)) return;
    seen.add(key);
    girlsAndTester.push(clean);
  };

  addOption(activeTesterName);
  getCollaboratorList(cfg).forEach(addOption);
  ADMIN_DIRECTORY.forEach((adm) => addOption(adm.label));

  return {
    options: girlsAndTester,
    defaultAssignee: activeTesterName?.trim() || girlsAndTester[0] || 'Greicy Kelly',
  };
}

export function createInitialTraineeByPerson(
  cfg: PortalConfig
): Record<string, TraineeProgressStore> {
  const map: Record<string, TraineeProgressStore> = {};
  getCollaboratorList(cfg).forEach((name) => {
    map[name] = EMPTY_TRAINEE_PROGRESS();
  });
  return map;
}

export function computeTraineeSummary(
  progress: TraineeProgressStore,
  trilha?: { items: Record<string, boolean>; quiz: Record<string, number>; valid: Record<string, unknown> }
): TraineeSummary {
  const d1Ok = (progress.best.d1 ?? 0) >= TRN_MIN.d1;
  const d2Ok = (progress.best.d2 ?? 0) >= TRN_MIN.d2;
  const d3Ok = (progress.best.d3 ?? 0) >= TRN_MIN.d3;
  const finalOk = (progress.best.final ?? 0) >= TRN_MIN.final;

  const completedStages = [d1Ok, d2Ok, d3Ok, finalOk].filter(Boolean).length;

  const allPracIds = TRAINEE_DAYS.flatMap((d) => d.prat.map((p) => p.id));
  const practicesDone = allPracIds.filter((id) => Boolean(progress.prac[id])).length;

  const totalTrilhaItems = TRILHA_STAGES.reduce((acc, s) => acc + s.items.length, 0);
  const doneTrilhaItems = trilha
    ? TRILHA_STAGES.reduce(
        (acc, s) => acc + s.items.filter(([id]) => Boolean(trilha.items[id])).length,
        0
      )
    : 0;
  const trilhaPct = totalTrilhaItems ? Math.round((doneTrilhaItems / totalTrilhaItems) * 100) : 0;

  let currentStageLabel = 'Trainee · Dia 1 (Básico)';
  if (finalOk) {
    currentStageLabel = 'Trainee Certificada';
  } else if (d1Ok && d2Ok && d3Ok) {
    currentStageLabel = 'Etapa Final (Prova Hard)';
  } else if (d1Ok && d2Ok) {
    currentStageLabel = 'Trainee · Dia 3 (Avançado)';
  } else if (d1Ok) {
    currentStageLabel = 'Trainee · Dia 2 (Intermediário)';
  }

  return {
    currentStageLabel,
    completedStages,
    totalStages: 4,
    practicesDone,
    totalPractices: allPracIds.length,
    trilhaPct,
    aiCasesApproved: progress.aiCasesApproved || 0,
  };
}

export const RECICLAGEM_MIN = 85;
export const RECICLAGEM_MAXT = 3;
export const RECICLAGEM_TIME_SECONDS = 18 * 60;
export const RECICLAGEM_CICLO_ATUAL = 'Ciclo 2026.2';

export const TENURE_LABELS: Record<TenureBracket, { label: string; short: string; badge: string }> = {
  veterana_1a: {
    label: 'Veterana · +1 ano de casa',
    short: '+1 ano',
    badge: 'Veterana (+1 ano)',
  },
  plena_6m: {
    label: 'Experiente · 6 a 12 meses',
    short: '6–12 meses',
    badge: '6–12 meses',
  },
  intermediaria_3m: {
    label: 'Intermediária · 3 a 6 meses',
    short: '3–6 meses',
    badge: '3–6 meses',
  },
  recente: {
    label: 'Recente · Em formação Trainee',
    short: 'Recente',
    badge: 'Recente',
  },
};

export const RECICLAGEM_MODULES: ReciclagemModuleDef[] = [
  {
    id: 'rec_agenda',
    ordem: '01',
    titulo: 'Agenda Médica Atualizada, Liderança e Reagendamento',
    foco: 'Alinhar a equipe veterana à regra atual da agenda médica (somente Hoje) e troca de médico.',
    deptKey: 'reagendamento',
    atualizacoes: [
      'A agenda do médico abre somente no dia (Hoje). Para reagendar para outro dia, é obrigatório solicitar abertura à Liderança (Katlen Pfeifer / Stephanye / Iris) ou usar uma data específica liberada.',
      'Ao reagendar, confira se é melhor manter o médico ou transferir para outro profissional com horário aberto no dia.',
      'Encaminhamento completo: envie link de consulta, link de convidado ou Nota Fiscal pelo chat e pela Negociação sem precisar pedir em outro setor.',
      'Regra das 2h permanece rígida: menos de 2h ou falta exige /devido e novo pagamento; aviso >= 2h segue sem custo.',
    ],
    checklist: [
      {
        id: 'r1_hoje',
        text: 'Validar regra de agenda do dia vs solicitação à Liderança para outra data',
        hint: 'Nunca prometer vaga futura sem solicitação formal à liderança ou data específica liberada.',
      },
      {
        id: 'r1_medico',
        text: 'Praticar reagendamento com troca de médico e seleção de horário disponível',
        hint: 'Em Consultas ou Negociação, alterar médico atualiza automaticamente os horários do dia.',
      },
      {
        id: 'r1_links',
        text: 'Encaminhar link de consulta, link de convidado e Nota Fiscal no fluxo',
        hint: 'Validar URL correta antes do envio e registrar em nota interna.',
      },
    ],
  },
  {
    id: 'rec_confirmacao',
    ordem: '02',
    titulo: 'Confirmação Ativa (4.1 a 4.4) e Suporte de Sala',
    foco: 'Eliminar vícios de confirmação passiva e padronizar o registro de tentativas.',
    deptKey: 'confirmacao',
    atualizacoes: [
      'Não confiar apenas nos lembretes automáticos (véspera, 07:00 e 2h): sem retorno do paciente no dia, ligar ativamente (4.4).',
      'Se não atender à ligação, enviar solicitação de contato e registrar horário + canal na nota interna.',
      'Na tela Todas as Consultas, remover o filtro "Status: Confirmadas", filtrar data/hora e ajustar para 50 linhas para não perder pendentes.',
      'Entrada em sala: /acesso (câmera e microfone), /aguarde ou /aguarde2 (atraso médico) e /faltou + nota de falta com ou sem custo.',
    ],
    checklist: [
      {
        id: 'r2_filtro',
        text: 'Localizar consultas sem confirmação removendo o filtro padrão de Confirmadas',
        hint: 'Evita deixar pacientes pendentes sem contato ativo no dia.',
      },
      {
        id: 'r2_ativa',
        text: 'Executar confirmação ativa 4.4 com registro de ligação e canal na nota',
        hint: 'O próximo atendente precisa saber quantas tentativas foram feitas.',
      },
      {
        id: 'r2_sala',
        text: 'Conduzir suporte de entrada (/acesso, /aguarde2) e fechamento de falta (/faltou)',
        hint: 'Sempre alinhar atraso médico no CRM e Suporte aos médicos.',
      },
    ],
  },
  {
    id: 'rec_auditoria',
    ordem: '03',
    titulo: 'Auditoria de Qualidade, Posologia e Fila de Solicitações',
    foco: 'Zerar erros críticos de auditoria cometidos por excesso de confiança na rotina.',
    deptKey: 'solicitacoes',
    atualizacoes: [
      'Proibição absoluta: nunca estimar gotas, horários ou ajuste de dose com base em casos parecidos — abrir "Posologia e orientações" ao médico.',
      'Ordem de prioridade na abertura do turno: Em atraso urgente → Intervenção (paciente aguardando retorno) → Pendente → Solicitado ao médico.',
      'Só mover para Concluído quando a entrega ao paciente no chat estiver confirmada e a receita/documento legível anexado.',
      'Encerramento limpo: nenhum chat deve ir para Resolvido sem nota interna descrevendo o desfecho.',
    ],
    checklist: [
      {
        id: 'r3_posologia',
        text: 'Encaminhar dúvidas de posologia/dose exclusivamente ao médico via Solicitação',
        hint: 'Mesmo veteranas nunca interpretam ou deduzem dose por conta própria.',
      },
      {
        id: 'r3_sla',
        text: 'Priorizar colunas Em atraso e Intervenção antes de escoar Pendentes novos',
        hint: 'Garante proteção de SLA em casos que já estão aguardando retorno.',
      },
      {
        id: 'r3_nota',
        text: 'Revisar padrão ouro de nota interna (data, hora, canal, ação e desfecho)',
        hint: 'Notas vagas como "resolvido" ou "faltou" reprovam na auditoria.',
      },
    ],
  },
  {
    id: 'rec_crm',
    ordem: '04',
    titulo: 'CRM Integrado, Suporte Médico e Postura de Referência',
    foco: 'Sincronia rápida entre paciente, CRM e médico e apoio às colaboradoras recentes.',
    deptKey: 'medicos',
    atualizacoes: [
      'No CRM, atualizar o card para "Consulta em andamento" com nota interna e status Aguardando assim que o paciente entrar.',
      'Quando o médico questionar ausência no Suporte aos médicos, checar CRM e chat do paciente antes de responder ou enviar /faltou.',
      'Objeções sobre cobrança de reagendamento <2h exigem postura empática e firme na política da ClickCannabis, sem abrir exceções informais.',
      'Veteranas apoiam o ritmo da operação mantendo histórico limpo para qualquer colega assumir o atendimento.',
    ],
    checklist: [
      {
        id: 'r4_crm',
        text: 'Sincronizar CRM, Chat do paciente e Suporte aos médicos sem conflito de status',
        hint: 'Evita marcar falta em paciente que está tentando liberar câmera/microfone.',
      },
      {
        id: 'r4_objecao',
        text: 'Tratar objeções sobre taxa de reagendamento (<2h) com empatia e regra clara',
        hint: 'Usar /devido e oferecer remarcação mediante novo pagamento ou acionar liderança em exceções reais.',
      },
      {
        id: 'r4_handoff',
        text: 'Registrar passagem de turno completa com pendências em aberto e solicitações',
        hint: 'Protege o turno seguinte e mantém padrão de empresa em escala.',
      },
    ],
  },
];

export const RECICLAGEM_PRESET_PONTOS = [
  'Agenda futura sem solicitação à Liderança',
  'Nota interna incompleta na etapa 4.4',
  'Reagendamento < 2h sem aplicar /devido',
  'Dúvida de posologia sem abrir Solicitação médica',
  'Chat encerrado sem registro de desfecho',
  'Card de CRM desatualizado durante atendimento',
];

export const RECICLAGEM_QUESTION_POOL: TraineeQuestionRaw[] = [
  {
    q: 'Uma paciente veterana liga pedindo para reagendar a consulta de hoje para daqui a 4 dias com o mesmo médico. Pela regra operacional atual da ClickCannabis, o que é correto fazer?',
    o: [
      'Abrir o calendário do mês e confirmar diretamente a vaga daqui a 4 dias sem avisar ninguém',
      'Explicar que a agenda médica abre somente no dia (Hoje); para outro dia é necessário solicitar abertura à Liderança (Katlen Pfeifer / Stephanye / Iris) ou utilizar uma data específica liberada, ou oferecer encaixe hoje com outro médico disponível',
      'Cancelar a consulta atual e pedir para a paciente tentar novamente na próxima semana',
      'Alterar o médico aleatoriamente para um dia futuro sem checar disponibilidade',
    ],
    c: 1,
    w: 'A agenda dos médicos abre somente no dia (Hoje). Datas futuras dependem de solicitação à Liderança ou data específica liberada.',
  },
  {
    q: 'Ao reagendar uma consulta hoje às 10:00, o médico atual não possui mais horários livres no dia, mas a Dra. Paula Rezende tem vaga às 15:30. Qual conduta está correta?',
    o: [
      'Recusar o reagendamento e mandar /devido mesmo tendo avisado com 4h de antecedência',
      'Informar ao paciente as opções disponíveis no dia, alterar o médico responsável na tela de reagendamento para Dra. Paula Rezende às 15:30, registrar em nota e encaminhar a confirmação no chat',
      'Encaixar no horário antigo do médico sem disponibilidade',
      'Encerrar o atendimento como Resolvido sem atualizar o sistema',
    ],
    c: 1,
    w: 'Na tela de reagendamento é possível alterar o médico responsável para visualizar os horários abertos do dia e atualizar o agendamento.',
  },
  {
    q: 'Um paciente solicita no chat o link para um familiar acompanhar a teleconsulta e também o comprovante fiscal do atendimento pago. O que você deve encaminhar?',
    o: [
      'Enviar o link exclusivo do médico para o familiar e dizer que não existe Nota Fiscal',
      'Encaminhar o Link de Convidado para o acompanhante e a Nota Fiscal emitida diretamente pelo menu da consulta/Negociação, registrando em nota',
      'Pedir para o paciente criar outro cadastro para o convidado',
      'Enviar apenas o link da anamnese de recorrência',
    ],
    c: 1,
    w: 'A operação dispõe de Link de Consulta (paciente), Link de Convidado (acompanhante) e Nota Fiscal para encaminhamento direto.',
  },
  {
    q: 'Na rotina de Confirmação (etapa 4.4), uma atendente veterana confiou apenas no disparo automático das 07:00 e de 2h antes. O paciente não respondeu e faltou. Onde houve falha operacional?',
    o: [
      'Nenhuma falha, pois os disparos automáticos substituem a confirmação humana',
      'Faltou a confirmação ativa (4.4): sem retorno do paciente no dia, é obrigatório ligar, enviar pedido de contato se não atender e registrar todas as tentativas nas notas',
      'A falha foi não ter enviado /faltou antes do horário da consulta',
      'Deveria ter cancelado a consulta às 07:05',
    ],
    c: 1,
    w: 'Os lembretes automáticos não substituem a confirmação ativa da etapa 4.4 quando o paciente não responde.',
  },
  {
    q: 'Ao abrir Consultas > Todas as consultas para checar a fila do dia, quais ajustes garantem que nenhuma consulta pendente fique oculta?',
    o: [
      'Manter o filtro "Status: Confirmadas" e visualizar apenas as primeiras 10 linhas',
      'Remover o filtro "Status: Confirmadas", filtrar o dia e intervalo de horário desejados e expandir a exibição para 50 linhas',
      'Filtrar apenas "Realizadas" e ordenar por médico',
      'Olhar somente a aba Histórico de consultas',
    ],
    c: 1,
    w: 'O filtro padrão mostra apenas Confirmadas em 10 linhas; removê-lo e ampliar para 50 linhas revela pendências reais.',
  },
  {
    q: 'Faltando 40 minutos para a consulta, o paciente pede reagendamento alegando imprevisto no trabalho e diz que "sempre reagendou de graça". Como uma colaboradora sênior deve conduzir? (marque todas as corretas)',
    o: [
      'Aplicar a regra das 2 horas enviando /devido com clareza e cordialidade, informando a necessidade de novo pagamento',
      'Não abrir exceção informal por conta própria nem apagar o registro do pedido',
      'Registrar a solicitação, a regra informada e o desfecho completo nas notas internas',
      'Liberar reagendamento gratuito para evitar desgaste com paciente antigo',
    ],
    c: [0, 1, 2],
    w: 'Regra de 2h vale para todos os pacientes; exceções reais passam pela Liderança, nunca por decisão informal isolada.',
  },
  {
    q: 'Na abertura do turno em Solicitações, há cards em todas as colunas: 2 em "Em atraso" (1 urgente há 36h), 3 em "Intervenção", 4 em "Pendente" e 2 em "Solicitado ao médico". Qual deve ser a sequência de ataque?',
    o: [
      'Atender os 4 Pendentes primeiro para zerar a coluna de entrada',
      'Tratar primeiro "Em atraso" (especialmente urgente) cobrando retorno médico e "Intervenção" (paciente aguardando nossa entrega/ajuste), e depois escoar "Pendente"',
      'Mover tudo de "Em atraso" para "Concluído" para limpar o indicador',
      'Responder apenas os cards sem anexo',
    ],
    c: 1,
    w: 'Gestão de fila sênior prioriza SLA vencido/em risco ("Em atraso" e "Intervenção") antes de novas entradas.',
  },
  {
    q: 'Uma paciente envia foto da receita dizendo: "Estou tomando 5 gotas, mas sinto pouca resposta. Posso subir para 10 gotas hoje?". Você já viu o médico orientar isso para outros pacientes. O que fazer?',
    o: [
      'Autorizar 10 gotas porque é uma dúvida recorrente e agiliza a fila',
      'Explicar que não podemos orientar ou alterar dosagem, registrar a dúvida e abrir Solicitação ("Posologia e orientações") para validação do médico responsável',
      'Sugerir aumentar para 7 gotas como meio-termo seguro',
      'Encerrar o chat com /confirmacao',
    ],
    c: 1,
    w: 'Jamais oriente, estime ou ajuste posologia clínica; toda conduta terapêutica pertence ao médico via Solicitação.',
  },
  {
    q: 'Às 14:04 (consulta das 14:00), o médico cobra no Suporte aos médicos: "Paciente João ainda não entrou, posso encerrar?". O que você verifica antes de responder? (marque todas as corretas)',
    o: [
      'Consultar o card do paciente no CRM e o chat dele para checar se enviou mensagem de erro de câmera/microfone',
      'Se o paciente estiver tentando entrar, enviar /acesso ao paciente e alinhar com o médico para aguardar o suporte técnico antes de dar falta',
      'Se não houve contato e passou da tolerância de 5 minutos, registrar nota de falta, enviar /faltou ao paciente e confirmar ao médico',
      'Responder ao médico "pode encerrar" sem olhar o CRM nem o chat do paciente',
    ],
    c: [0, 1, 2],
    w: 'Sempre cruze CRM + chat do paciente antes de confirmar falta ao médico, evitando perda de consulta por erro técnico.',
  },
  {
    q: 'Em qual situação o atalho /aguarde2 deve ser utilizado?',
    o: [
      'Antes do paciente entrar na sala de teleconsulta',
      'Quando o paciente já acessou a sala (card em Aguardando no CRM), mas o médico ainda está finalizando o atendimento anterior e atrasou para entrar',
      'Para cobrar pagamento de reagendamento sem aviso prévio',
      'Logo após o paciente faltar sem justificativa',
    ],
    c: 1,
    w: '/aguarde2 tranquiliza o paciente que já está na sala aguardando a entrada do médico.',
  },
  {
    q: 'Em uma auditoria interna feita por Ana Gabriela, Michele ou Brenda, quais registros na nota interna reprovam o atendimento?',
    o: [
      '"14:15 - Ligação realizada para confirmar consulta das 16h (não atendeu). Enviado pedido de contato no WhatsApp."',
      '"Faltou." ou "Resolvido." sem horário, canal, tentativas de contato nem desfecho',
      '"Paciente solicitou tradução de receita ilegível; aberta solicitação #402 para Dr. Marcos."',
      '"Reagendado para hoje 17h com Dra. Helena após aviso prévio de 3h (sem custo)."',
    ],
    c: 1,
    w: 'Notas genéricas sem contexto ("Faltou.", "Resolvido.") impedem a continuidade por outra atendente e reprovam na auditoria.',
  },
  {
    q: 'O médico devolveu uma solicitação na coluna Intervenção com a receita anexada, porém a posologia continua ilegível/confusa. Qual a conduta correta?',
    o: [
      'Interpretar o texto aproximado para não devolver ao médico e concluir rápido',
      'Não interpretar nem concluir; retornar a solicitação ao médico pedindo esclarecimento legível em texto e só enviar ao paciente após validação inequívoca',
      'Enviar a imagem ilegível e pedir para o paciente tentar ler sozinho',
      'Excluir o anexo e marcar como Dúvida',
    ],
    c: 1,
    w: 'Só conclua uma solicitação com orientação clínica 100% legível e validada pelo médico.',
  },
  {
    q: 'Ao concluir a solicitação do paciente no chat (ex.: envio de receita traduzida), quais condições são obrigatórias antes de mover o card para Concluído? (marque todas as corretas)',
    o: [
      'Ter enviado o retorno completo e verificado ao paciente no chat',
      'Ter anexos corretos conferidos (sem arquivo trocado ou incompleto)',
      'Ter registrado nota interna resumindo a entrega e atualizado o status do atendimento',
      'Mover para Concluído assim que o médico respondeu no chat dele, antes mesmo de enviar ao paciente',
    ],
    c: [0, 1, 2],
    w: 'Concluído significa que o paciente já recebeu a entrega correta e todo o histórico foi documentado.',
  },
  {
    q: 'Qual é a tolerância oficial de atraso informada pelo comando /importante?',
    o: [
      '15 minutos de tolerância sem cobrança',
      'Até 5 minutos de atraso na consulta',
      '10 minutos para primeira consulta e 20 minutos para retorno',
      'Não existe tolerância após o horário exato',
    ],
    c: 1,
    w: 'A tolerância oficial da ClickCannabis é de até 5 minutos (/importante).',
  },
  {
    q: 'Durante a passagem de turno de uma colaboradora veterana, o que NÃO pode faltar para quem assume o próximo horário?',
    o: [
      'Encerrar todos os chats em aberto às pressas sem nota para entregar a fila zerada',
      'Listar solicitações em Atraso/Intervenção, confirmações 4.4 pendentes com tentativas já feitas e alinhamentos combinados com médicos ou Liderança',
      'Passar apenas o número total de atendimentos realizados no dia',
      'Deixar solicitações urgentes sem etiqueta de urgência para não assustar o próximo turno',
    ],
    c: 1,
    w: 'Passagem de turno madura documenta riscos, atrasos, tentativas 4.4 e combinados com médicos/liderança.',
  },
  {
    q: 'Você percebe que uma colega recém-chegada está respondendo pacientes em "Suporte aos pacientes" sem abrir a Negociação para conferir se o pedido/entrega já foi pago ou enviado. Qual postura reflete nível sênior na ClickCannabis?',
    o: [
      'Ignorar para não parecer invasiva, já que não é sua função',
      'Orientar de forma acolhedora mostrando onde abrir a Negociação (Consultas e Entregas) para checar o histórico antes de responder e reforçar com a Treinadora (Andréia) se persistir',
      'Responder no lugar dela sem explicar o motivo',
      'Reclamar diretamente com o paciente sobre o erro da colega',
    ],
    c: 1,
    w: 'Cultura de empresa em crescimento une autonomia, colaboração respeitosa entre pares e feedback alinhado à Treinadora e Liderança.',
  },
];

export function getDefaultVeteranMeta(rawName: string): {
  tenure: TenureBracket;
  subsetor: string;
} {
  const key = canonicalPersonKey(rawName);
  const member = EQUIPE.find((m) => canonicalPersonKey(m.nome) === key);
  if (!member) {
    return { tenure: 'plena_6m', subsetor: 'Confirmação' };
  }
  if (member.subsetor === 'Trainee' || key === 'aninha') {
    return { tenure: 'recente', subsetor: member.subsetor };
  }
  if (
    member.subsetor === 'Auditoria' ||
    ['simone xavier', 'julyana oliveira', 'isabel bach', 'carla costa', 'greicy kelly oliveira quintela'].includes(
      norm(member.nome)
    )
  ) {
    return { tenure: 'veterana_1a', subsetor: member.subsetor };
  }
  return { tenure: 'plena_6m', subsetor: member.subsetor };
}

export function EMPTY_RECICLAGEM_PROGRESS(name = ''): ReciclagemPersonProgress {
  const meta = name ? getDefaultVeteranMeta(name) : { tenure: 'plena_6m' as TenureBracket, subsetor: 'Confirmação' };
  return {
    tenure: meta.tenure,
    subsetorPrincipal: meta.subsetor,
    ciclo: RECICLAGEM_CICLO_ATUAL,
    checklist: {},
    examTries: 0,
    calibracoes: [],
  };
}

export function createInitialReciclagemByPerson(
  cfg: PortalConfig
): Record<string, ReciclagemPersonProgress> {
  const map: Record<string, ReciclagemPersonProgress> = {};
  getCollaboratorList(cfg).forEach((name) => {
    map[name] = EMPTY_RECICLAGEM_PROGRESS(name);
  });
  return map;
}

export function computeReciclagemStatus(rec: ReciclagemPersonProgress): {
  status: ReciclagemStatus;
  checklistDone: number;
  checklistTotal: number;
  pct: number;
  examPassed: boolean;
} {
  const allIds = RECICLAGEM_MODULES.flatMap((m) => m.checklist.map((c) => c.id));
  const checklistDone = allIds.filter((id) => Boolean(rec.checklist[id])).length;
  const checklistTotal = allIds.length;
  const examPassed = (rec.examBest ?? 0) >= RECICLAGEM_MIN;

  let status: ReciclagemStatus = 'Pendente';
  if (examPassed && checklistDone === checklistTotal) {
    status = 'Aprovada';
  } else if (checklistDone > 0 || rec.examTries > 0 || rec.calibracoes.some((c) => !c.resolvido)) {
    status = 'Em reciclagem';
  }

  const pct = Math.round(
    ((checklistDone / Math.max(1, checklistTotal)) * 0.6 + (examPassed ? 0.4 : 0)) * 100
  );

  return {
    status,
    checklistDone,
    checklistTotal,
    pct,
    examPassed,
  };
}



