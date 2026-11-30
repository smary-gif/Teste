export type VideoVisualType =
  | 'chat'
  | 'agendamento'
  | 'reagendamento'
  | 'confirmacao'
  | 'crm'
  | 'medicos'
  | 'kanban';

export interface SubsectorVideoTopic {
  title: string;
  detail: string;
}

export interface SubsectorVideoScene {
  id: string;
  title: string;
  screenLabel: string;
  narration: string;
  visualType: VideoVisualType;
  highlights: string[];
  topics?: SubsectorVideoTopic[];
  callout: string;
  durationSec: number;
  audioUrl?: string;
}

export const OFFICIAL_VIDEO_VERSION = '2026-11-30-manuais-v4';

export interface SubsectorVideoScript {
  key: string;
  version?: string;
  title: string;
  subtitle: string;
  totalLabel: string;
  externalVideoUrl?: string;
  scenes: SubsectorVideoScene[];
}

export const SUBSECTOR_VIDEOS: Record<string, SubsectorVideoScript> = {
  geral: {
    key: 'geral',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Chat geral (Guia do Operador)',
    subtitle:
      '5 slides detalhados · Fila Não lidos, Diálogos Favoritos, regras da clínica, encaminhamentos e botão Suporte.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'g1',
        title: '01. Fila Não lidos e leitura completa',
        screenLabel: 'clickchat.clickagendamento.com · Chat › Não lidos',
        narration:
          'Acesse Departamentos, filtre Não lidos por Atualização: Mais antigos, leia todo o histórico, Dados do Atendimento e Atributos antes de responder.',
        visualType: 'chat',
        highlights: ['Não lidos · Mais antigos', 'Dados e Atributos', 'Checar Diálogo API'],
        topics: [
          {
            title: 'Filtrar Não lidos e ordenar pelos mais antigos',
            detail:
              'Em Chat › Departamentos, filtre Não lidos e ordene por Atualização: Mais antigos (em dupla, divida recentes e antigos).',
          },
          {
            title: 'Ler histórico, Dados, Atributos e disparo API',
            detail:
              'Role toda a conversa; confira Departamento, Funil, Médico, links em Atributos e dê continuidade ao último Diálogo API ou Template meta.',
          },
        ],
        callout:
          'Nunca marque como lido sem responder e dê uma subidinha antes do template para não perder pedido de cancelamento.',
        durationSec: 10,
      },
      {
        id: 'g2',
        title: '02. Diálogos Favoritos e modo Nota',
        screenLabel: 'ClickChat · Executar ▷ · Whatsapp vs Nota',
        narration:
          'Use Diálogos Favoritos no botão Executar, responda da mensagem mais antiga para a mais nova e mude para Nota sempre que registrar informações internas.',
        visualType: 'chat',
        highlights: ['Diálogos Favoritos ▷', 'Mais antiga → mais nova', 'Trocar para Nota'],
        topics: [
          {
            title: 'Executar ▷ Diálogos Favoritos oficiais',
            detail:
              'Use fluxos prontos como API | Pagamento Confirmado, Confirmação de Agendamento, Lembrete 10m e INICIAL - Solicitação de Contato.',
          },
          {
            title: 'Ordem cronológica e notas fixadas',
            detail:
              'Responda da mensagem mais antiga à mais nova; troque de Whatsapp para Nota nos registros internos e fixe notas cruciais.',
          },
        ],
        callout:
          'Use o atalho /link para agilizar envios de links e nunca pule mensagens antigas pendentes na conversa.',
        durationSec: 10,
      },
      {
        id: 'g3',
        title: '03. Regras da clínica e situações frequentes',
        screenLabel: 'Regras ClickCannabis · Janela 24h · /link',
        narration:
          'A Click não prescreve flores, apenas gomas, óleos e soft gels via Anvisa, com consulta média de 20 minutos, tolerância de 5 minutos e regra de 2 horas.',
        visualType: 'chat',
        highlights: ['Sem flores (só Anvisa)', 'Consulta 20 min · Tol. 5 min', 'Janela 24h fechada'],
        topics: [
          {
            title: 'Produtos permitidos, duração e prazos',
            detail:
              'Click não prescreve flores ou plantas (só gomas, óleos e soft gels). Consulta dura em média 20 min, tolerância de 5 min e reagendamento < 2h cobra novo pagamento.',
          },
          {
            title: 'Janela de 24h fechada e correção cadastral',
            detail:
              'Com janela de 24h fechada, envie INICIAL - Solicitação de Contato. Nome ou e-mail errados são corrigidos na Negociação em Editar informações.',
          },
        ],
        callout:
          'Jamais prometa prescrição de flores ou libere isenção fora da regra sem respaldo da coordenação.',
        durationSec: 10,
      },
      {
        id: 'g4',
        title: '04. Exames e encaminhamento como Não lido',
        screenLabel: 'Solicitação Médica (3 dias úteis) · Departamentos',
        narration:
          'Resultados de exame exigem abrir Solicitação ao médico com prazo de 3 dias úteis e tag Solicitação Aberta; ao transferir setor, mantenha como Não lido.',
        visualType: 'chat',
        highlights: ['Exame → Solicitação (3d)', 'Tag Solicitação Aberta', 'Transferir: Não lido'],
        topics: [
          {
            title: 'Resultado de exame → Solicitação ao médico',
            detail:
              'Envio de exames exige abrir Solicitação ao médico (prazo de 3 dias úteis) e marcar a etiqueta "Solicitação Aberta" no atendimento.',
          },
          {
            title: 'Encaminhar mantendo como Não lido',
            detail:
              'Assuntos de Agendamento, Reagendamento, Confirmação ou Solicitações devem ser transferidos de Departamento mantendo o chat como Não lido.',
          },
        ],
        callout:
          'Dúvidas clínicas, gotas ou ajuste de receita nunca são respondidas no chat: encaminhe para Solicitações.',
        durationSec: 10,
      },
      {
        id: 'g5',
        title: '05. Suporte técnico e encerramento seguro',
        screenLabel: 'Suporte (canto inferior direito) · Nota & Resolvido',
        narration:
          'Em erros do sistema, acione o botão Suporte com Título, Tipo, Descrição e gravação de tela; conclua o atendimento salvando a Nota e marcando Resolvido.',
        visualType: 'chat',
        highlights: ['Botão Suporte + Evidência', 'Nota interna salva', 'Status: Resolvido'],
        topics: [
          {
            title: 'Abrir chamado no botão Suporte',
            detail:
              'Erro no sistema? Clique em Suporte (canto inferior direito) e preencha Título, Tipo, Descrição e Evidência (Capturar ou Gravar tela).',
          },
          {
            title: 'Registrar Nota final e marcar Resolvido',
            detail:
              'Salve a Nota interna resumindo o desfecho e, quando não houver transferência de setor, altere o status para Resolvido.',
          },
        ],
        callout:
          'Transferiu para outro departamento? Deixe Não lido. Finalizou no Geral? Salve a Nota e marque Resolvido.',
        durationSec: 10,
      },
    ],
  },

  agendamento: {
    key: 'agendamento',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Pipe e Chat de Agendamento',
    subtitle:
      '5 slides detalhados · Pipeline Aguardando Agendamento (+4 semanas), caixa do chat, link Hoje vs Manual e Nome/E-mail/CPF.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'a1',
        title: '01. Acessar o Pipeline de não agendados',
        screenLabel: 'Home › Acesso Rápido › Seta seguinte › Pipeline',
        narration:
          'O Pipe reúne pacientes que já pagaram mas não agendaram. Acesse Pipeline em Ativos, Aguardando Agendamento, priorizando os mais antigos com mais de 4 semanas.',
        visualType: 'agendamento',
        highlights: ['Home › Acesso Rápido › Pipe', 'Ativos · Aguardando Agendamento', 'Prioridade: +4 semanas'],
        topics: [
          {
            title: 'Caminho exato do Pipe no sistema',
            detail:
              'Entre em Home › Acesso Rápido › Seta seguinte › Pipeline e abra a aba Ativos → Aguardando Agendamento.',
          },
          {
            title: 'Priorizar pendentes mais antigos (+4 semanas)',
            detail:
              'Atenda primeiro os negócios marcados com "+4 semanas" para recuperar pacientes que já pagaram e ficaram travados sem horário.',
          },
        ],
        callout:
          'Todo paciente em Aguardando Agendamento já está com pagamento realizado e precisa apenas marcar a consulta.',
        durationSec: 10,
      },
      {
        id: 'a2',
        title: '02. Atender na caixa Consulta Médica - Agendamento',
        screenLabel: 'ClickChat · Consulta Médica - Agendamento',
        narration:
          'Na caixa Consulta Médica - Agendamento, confirme o pagamento aprovado, cheque se o paciente é recorrente e faça abordagem proativa para concluir o horário.',
        visualType: 'agendamento',
        highlights: ['Confirmar pagamento', 'Checar Recorrência', 'Contato proativo'],
        topics: [
          {
            title: 'Confirmar pagamento e checar recorrência',
            detail:
              'Antes de ofertar horários, valide que o pagamento foi aprovado e confira no sistema se é Primeira consulta ou Recorrência.',
          },
          {
            title: 'Contato proativo pelo Pipe ou chat',
            detail:
              'Chame o paciente de forma acolhedora para lembrar da consulta paga e ajudá-lo a escolher o melhor horário disponível.',
          },
        ],
        callout:
          'Na ClickCannabis existem apenas Primeira consulta e Recorrência (nunca consulta gratuita ou cortesia).',
        durationSec: 10,
      },
      {
        id: 'a3',
        title: '03. Regra do Link Automático vs Outra data',
        screenLabel: 'Link Automático (Hoje) · Agendamento Manual',
        narration:
          'Após pagar, o link automático enviado ao paciente libera apenas horários de Hoje; para qualquer outra data, o time faz o agendamento manualmente.',
        visualType: 'agendamento',
        highlights: ['Link automático: só Hoje', 'Outra data: manual', 'Mesmo médico no retorno'],
        topics: [
          {
            title: 'Link automático libera somente o dia atual (Hoje)',
            detail:
              'Explique que o link recebido após o pagamento exibe exclusivamente vagas abertas para Hoje.',
          },
          {
            title: 'Outra data exige agendamento manual do time',
            detail:
              'Se o paciente preferir outro dia, consulte a agenda (ou peça liberação conforme o fluxo) e agende manualmente pelo sistema.',
          },
        ],
        callout:
          'Em consultas de Recorrência, ofereça primeiro os horários do mesmo médico da consulta anterior.',
        durationSec: 10,
      },
      {
        id: 'a4',
        title: '04. Dados obrigatórios (Nome, E-mail, CPF) e /importante',
        screenLabel: 'Agendamento Manual · Nome + E-mail + CPF · /importante',
        narration:
          'Antes de finalizar o agendamento manual, confirme Nome completo, E-mail e CPF do paciente; depois de marcar, envie /importante na hora.',
        visualType: 'agendamento',
        highlights: ['Nome completo · E-mail · CPF', 'Salvar reserva', 'Disparar /importante'],
        topics: [
          {
            title: 'Coletar Nome completo, E-mail e CPF',
            detail:
              'Para concluir qualquer agendamento manual no sistema, valide obrigatoriamente Nome completo, E-mail e CPF sem abreviações.',
          },
          {
            title: 'Enviar /importante logo após confirmar',
            detail:
              'Dispare /importante para formalizar a tolerância de 5 minutos e a regra de 2 horas para reagendamento sem custo.',
          },
        ],
        callout:
          'Nunca finalize um agendamento manual faltando CPF, E-mail válido ou Nome completo.',
        durationSec: 10,
      },
      {
        id: 'a5',
        title: '05. Salvar nota e envio direto para Consulta Médica',
        screenLabel: 'Nota Interna · Depto: Consulta médica (Chat geral)',
        narration:
          'Registre na nota interna o médico, data e horário marcados; assim que o paciente agenda, a conversa vai direto para o departamento Consulta médica, que é o Chat geral.',
        visualType: 'agendamento',
        highlights: ['Nota: médico + data + hora', 'Consulta médica (Geral)', 'Direto ao agendar'],
        topics: [
          {
            title: 'Registrar médico, data e hora na nota interna',
            detail:
              'Deixe salvo em Nota interna o profissional escolhido, dia, horário e se o contato veio do Pipeline.',
          },
          {
            title: 'Vai direto para Consulta médica (Chat geral)',
            detail:
              'Quando o paciente agenda a consulta, o atendimento vai direto para o departamento Consulta médica, que é o Chat geral.',
          },
        ],
        callout:
          'Assim que o agendamento é concluído, o chat vai direto para Consulta médica (Chat geral).',
        durationSec: 10,
      },
    ],
  },

  reagendamento: {
    key: 'reagendamento',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Reagendamento de Consultas',
    subtitle:
      '5 slides detalhados · Fluxo 5 etapas, regra das 2h (/devido), exceções <1h, fora de horário e regra pediátrica.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'r1',
        title: '01. Conferir Atributos e fluxo em 5 etapas',
        screenLabel: 'Atributos · ClickAgendamento · Delegação Automática',
        narration:
          'Comece conferindo nome, médico, data e horário em Atributos, verifique o prazo, alinhe novos horários, atualize o ClickAgendamento e deixe a delegação automática rodar.',
        visualType: 'reagendamento',
        highlights: ['Checar Atributos', 'Fluxo 5 etapas', 'Delegação Consulta Médica'],
        topics: [
          {
            title: 'Etapas 1 a 3: Atributos, prazo e preferência',
            detail:
              'Confirme nome, médico, data e hora em Atributos; avalie o prazo de antecedência e consulte a agenda conforme a preferência do paciente.',
          },
          {
            title: 'Etapas 4 e 5: ClickAgendamento e delegação',
            detail:
              'Atualize no ClickAgendamento, reforce tolerância de 5 min e conclua: ocorre delegação automática para Consulta Médica.',
          },
        ],
        callout:
          'Sempre valide os dados originais em Atributos antes de prometer qualquer horário novo.',
        durationSec: 10,
      },
      {
        id: 'r2',
        title: '02. Regra das 2 horas, /devido e exceções (< 1h)',
        screenLabel: 'Antecedência ≥ 2h vs < 2h · Exceções Saúde/Emergência',
        narration:
          'Com 2 horas ou mais de aviso é gratuito; abaixo de 2 horas ou falta envie /devido e aguarde pagamento. Emergências abaixo de 1 hora passam por análise de isenção.',
        visualType: 'reagendamento',
        highlights: ['≥ 2h: sem custo', '< 2h / falta: /devido', 'Exceção < 1h (emergência)'],
        topics: [
          {
            title: 'Regra padrão: ≥ 2h grátis · < 2h ou falta = /devido',
            detail:
              'Abaixo de 2h ou em falta, envie /devido com link Pix ou Cartão e aguarde a confirmação do pagamento no sistema antes de remarcar.',
          },
          {
            title: 'Exceções de saúde/emergência (< 1h vs > 1h)',
            detail:
              'Com menos de 1h em saúde ou emergência, analise isenção (médico recebe pelo horário). Com mais de 1h sem exceção, aplica-se a regra padrão.',
          },
        ],
        callout:
          'Nunca remarque pedido sujeito a /devido antes de o novo pagamento constar confirmado no sistema.',
        durationSec: 10,
      },
      {
        id: 'r3',
        title: '03. Pacientes fora do horário do médico (Cap. 2)',
        screenLabel: 'CRM Dashboard · Recorrente vs Novo Lead',
        narration:
          'No CRM Dashboard, ao achar consulta fora do horário médico, remarque Recorrente no mesmo médico sem custo; para Novo Lead, tente trocar de médico no mesmo horário.',
        visualType: 'reagendamento',
        highlights: ['CRM Dashboard', 'Recorrente → mesmo médico', 'Novo Lead → troca horário'],
        topics: [
          {
            title: 'Paciente Recorrente fora do horário',
            detail:
              'Contate o paciente, informe a indisponibilidade do profissional e reagende para nova data com o mesmo médico sem novo pagamento.',
          },
          {
            title: 'Novo Lead fora do horário',
            detail:
              'Tente trocar para outro médico disponível no mesmo dia e horário (sem precisar contatar); se não houver vaga, contate e remarque sem cobrança.',
          },
        ],
        callout:
          'Falha de grade ou indisponibilidade do médico nunca gera cobrança de taxa ao paciente.',
        durationSec: 10,
      },
      {
        id: 'r4',
        title: '04. Regra de pacientes pediátricos e links',
        screenLabel: 'Atendimento Pediátrico · Links e NFS-e',
        narration:
          'Pacientes infantis só podem ir para médicos com atendimento pediátrico; atualize a consulta, envie o link correto ou de convidado e reforce a tolerância de 5 minutos.',
        visualType: 'reagendamento',
        highlights: ['Validar médico pediátrico', 'Link sala / Convidado', 'NFS-e R$ 45 + R$ 5'],
        topics: [
          {
            title: 'Validação obrigatória de perfil pediátrico',
            detail:
              'Crianças só podem ser transferidas ou agendadas com médicos que atendem pediatria — nunca faça troca automática sem validar.',
          },
          {
            title: 'Links atualizados e Notas Fiscais',
            detail:
              'Envie o novo link da sala (ou Link de convidado para acompanhante) e, se pedido, reenvie as NFS-e (R$ 45 médico + R$ 5 Click).',
          },
        ],
        callout:
          'Trocar paciente pediátrico para médico não habilitado cancela o atendimento na hora da sala.',
        durationSec: 10,
      },
      {
        id: 'r5',
        title: '05. Checklist final, nota interna e Resolvido',
        screenLabel: 'Checklist ClickAgendamento · Nota · Resolvido',
        narration:
          'Finalize validando médico, data, horário, status salvo e perfil pediátrico no checklist, salve a nota completa e conclua o atendimento.',
        visualType: 'reagendamento',
        highlights: ['Checklist completo', 'Nota com regra das 2h', 'Status salvo'],
        topics: [
          {
            title: 'Checklist final de conferência',
            detail:
              'Confirme profissional correto na agenda, data e hora atualizadas, status salvo no ClickAgendamento e perfil pediátrico validado.',
          },
          {
            title: 'Nota interna detalhada + delegação',
            detail:
              'Anote motivo, regra das 2h (isento/pago) e novo horário na nota; confira a delegação automática para Consulta Médica.',
          },
        ],
        callout:
          'Um checklist rigoroso antes de fechar evita que o paciente chegue em horário errado no dia da consulta.',
        durationSec: 10,
      },
    ],
  },

  confirmacao: {
    key: 'confirmacao',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Confirmação (Manual Oficial)',
    subtitle:
      '5 slides detalhados · Todas as consultas, ligar/áudio (Cap. 01), antecipação 2h, Anamnese, padrão de nome e Consulta médica.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'c1',
        title: '01. Filtrar Todas as consultas e régua 4.1–4.3',
        screenLabel: 'Todas as consultas · Remover tag Confirmadas',
        narration:
          'Em Todas as consultas, remova a tag Confirmadas no X, filtre data e turno com 50 linhas e acompanhe os marcos 4.1, 4.2 e 4.3 respondendo com /confirmacao.',
        visualType: 'confirmacao',
        highlights: ['X na tag Confirmadas', '50 linhas por página', 'Marcos 4.1–4.3 + /confirmacao'],
        topics: [
          {
            title: 'Limpar tag Confirmadas e ajustar para 50 linhas',
            detail:
              'Clique no X da tag Confirmadas, filtre a data/horário desejados e altere a visualização para 50 linhas por página.',
          },
          {
            title: 'Acompanhar 4.1, 4.2 (07h / 2h) e 4.3 (10 min)',
            detail:
              'Quando o paciente responder confirmando qualquer lembrete da régua, dispare imediatamente o atalho /confirmacao.',
          },
        ],
        callout:
          'Deixar a tag Confirmadas ligada oculta exatamente os pacientes que ainda não confirmaram presença.',
        durationSec: 10,
      },
      {
        id: 'c2',
        title: '02. Cap. 01 · Regra de ouro do contato (4.4)',
        screenLabel: 'Ligar · Enviar áudio · Janela 24h fechada',
        narration:
          'Sem contato hoje, ligue sempre; se a resposta passar de 3 horas, mande áudio; se não atender e a janela de 24 horas fechar, envie Solicitação de contato.',
        visualType: 'confirmacao',
        highlights: ['Sem contato → LIGAR', 'Lento > 3h → Áudio', '24h fechada → Solicitação'],
        topics: [
          {
            title: 'Sem contato hoje → LIGAR · Resposta > 3h → Áudio',
            detail:
              'Nunca deixe de ligar para quem não deu sinal hoje. Se estiver com resposta lenta (> 3h), envie áudio; ativo no chat, use o template.',
          },
          {
            title: 'Ligação sem sucesso + janela de 24h fechada',
            detail:
              'Dispare o template "INICIAL - Solicitação de Contato" e anote todas as tentativas (horário e canal) nas notas internas.',
          },
        ],
        callout:
          'É dever tentar contato por todos os meios disponíveis: nunca pule a ligação telefônica.',
        durationSec: 10,
      },
      {
        id: 'c3',
        title: '03. Cap. 02 e 03 · Antecipar faltas e cobrar Anamnese',
        screenLabel: 'Antecipação (2h) · Anamnese · /importante',
        narration:
          'Notou risco de falta ou atraso? Avise o Reagendamento dentro do prazo de 2 horas e cobre o preenchimento completo da Anamnese com /importante.',
        visualType: 'confirmacao',
        highlights: ['Avisar Reagendamento < 2h', 'Cobrar Anamnese', 'Reforçar /importante'],
        topics: [
          {
            title: 'Cap. 02 · Antecipar faltas dentro das 2 horas',
            detail:
              'Ao perceber qualquer sinal de possível falta ou remarcação, acione imediatamente o subsetor de Reagendamento antes do prazo de 2h.',
          },
          {
            title: 'Cap. 03 · Cobrança da Anamnese e /importante',
            detail:
              'Verifique se a anamnese foi preenchida antes da consulta e reforce as regras oficiais enviando /importante no chat.',
          },
        ],
        callout:
          'Antecipar possíveis faltas é responsabilidade da Confirmação e evita horários médicos ociosos.',
        durationSec: 10,
      },
      {
        id: 'c4',
        title: '04. Cap. 04 · Padrão de cadastro (CRM e ClickChat)',
        screenLabel: 'Cadastro Oficial · Nome Completo Padronizado',
        narration:
          'Mantenha o cadastro no CRM e ClickChat com nome completo e apenas primeiras letras maiúsculas, sem abreviações, caixa alta ou emojis.',
        visualType: 'confirmacao',
        highlights: ['1ª letra maiúscula', 'Sem abreviação / CAPS', 'Sem emojis no nome'],
        topics: [
          {
            title: 'Formato correto: Maria Carolina Silva',
            detail:
              'Escreva o nome completo com iniciais maiúsculas e o restante minúsculo tanto no CRM quanto no perfil do ClickChat.',
          },
          {
            title: 'Proibido: MARIA C. SILVA 😊',
            detail:
              'Remova CAPS LOCK, pontos/abreviações e emojis na Negociação em Editar informações para não gerar erro em receitas e NFS-e.',
          },
        ],
        callout:
          'Nome abreviado, em caixa alta ou com emoji prejudica emissão de receita médica e Nota Fiscal.',
        durationSec: 10,
      },
      {
        id: 'c5',
        title: '05. Permanência na caixa e quando alterar',
        screenLabel: 'Caixa Confirmação · /confirmacao · Só muda se pedir algo',
        narration:
          'Na Confirmação, o paciente continua na caixa. Se ele confirmar, basta mandar o atalho de confirmação e ele segue no chat; só altere o departamento se pedir reagendamento ou outra informação.',
        visualType: 'confirmacao',
        highlights: ['Continua na Confirmação', 'Confirmou → /confirmacao', 'Só muda se pedir outro setor'],
        topics: [
          {
            title: 'Confirmou? Só enviar /confirmacao e manter na caixa',
            detail:
              'Quando o paciente confirmar presença, envie apenas o atalho /confirmacao: ele continua normalmente no chat dentro da caixa de Confirmação.',
          },
          {
            title: 'Só altere se pedir reagendamento ou outra informação',
            detail:
              'Não tire da caixa sem necessidade: altere o departamento apenas se o paciente solicitar reagendamento ou outra informação de outro setor.',
          },
        ],
        callout:
          'Paciente confirmado recebe /confirmacao e continua na caixa de Confirmação até a consulta.',
        durationSec: 10,
      },
    ],
  },

  andamento: {
    key: 'andamento',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Suporte aos Pacientes (Acompanhamento V11)',
    subtitle:
      '5 slides detalhados · Regras e Meet, fluxo 6 passos, faltas 1ª consulta vs retorno, sem receita (Bianca) e queda do CFM.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 's1',
        title: '01. Caixa limpa, status corretos e contingência Meet',
        screenLabel: 'Consulta médica - em atendimento · Google Meet',
        narration:
          'Consultas duram de 10 a 20 minutos e o link 10 minutos antes traz o chat para em atendimento. Mantenha o chat limpo e use Google Meet se o link oficial falhar.',
        visualType: 'crm',
        highlights: ['Chat Sempre Limpo', '3 Status oficiais', 'Contingência: Meet'],
        topics: [
          {
            title: 'Caixa limpa e uso correto dos 3 status',
            detail:
              'Responda tudo e marque como lida (Chat Sempre Limpo). Status: Em atendimento (próximo do horário), Aguardando (em sala/receita) e Aberto (falta).',
          },
          {
            title: 'Falha técnica no link oficial → Google Meet',
            detail:
              'Se a sala oficial apresentar falha de conexão, gere e envie link do Google Meet tanto para o paciente quanto para o médico.',
          },
        ],
        callout:
          'Status Aguardando indica que o paciente já está em atendimento ou esperando emissão da receita.',
        durationSec: 10,
      },
      {
        id: 's2',
        title: '02. Fluxo em 6 passos: /conseguiu até /andamento',
        screenLabel: '10 min antes (/conseguiu) · No horário (/lembrando)',
        narration:
          'Dez min antes envie /conseguiu guiando câmera e microfone; no horário envie /lembrando, áudio e ligue. Entrou na sala? Mande /andamento e mude para Aguardando.',
        visualType: 'crm',
        highlights: ['/conseguiu · Câmera/Áudio', '/lembrando + Áudio + Ligar', '/andamento → Aguardando'],
        topics: [
          {
            title: '10 min antes (/conseguiu) e no horário (/lembrando)',
            detail:
              'Ajude com câmera/microfone e "Entrar na consulta". Na hora marcada, envie /lembrando + áudio + ligação anotando a tentativa e avise se o médico já está na sala.',
          },
          {
            title: 'Entrou na sala → /andamento + Status Aguardando',
            detail:
              'Paciente conectado? Envie /andamento (ou /aguarde), salve nota "Consulta em andamento" e mude o status para Aguardando.',
          },
        ],
        callout:
          'Ligar no horário da consulta e destravar câmera/microfone recupera atendimentos na hora.',
        durationSec: 10,
      },
      {
        id: 's3',
        title: '03. Faltas (1ª consulta vs Retorno) e pós-tolerância',
        screenLabel: 'Falta 1ª Consulta · Retorno (Gabriela Mello) · Andreia',
        narration:
          'Na falta de 1ª consulta envie /faltou para Reagendamento; no retorno encaminhe para Gabriela Mello em Pós-vendas. Acesso após tolerância vai para Reagendamento com Andreia.',
        visualType: 'crm',
        highlights: ['1ª Consulta → Reagendamento', 'Retorno → Gabriela Mello', 'Pós-tolerância → Andreia'],
        topics: [
          {
            title: 'Falta 1ª consulta vs Falta Retorno',
            detail:
              '1ª: nota "FALTA", /faltou, Não lido → "Consulta médica - Reagendamento". Retorno: nota "FALTA", Dept "Pós-vendas → Agendamento", Resp. Gabriela Mello, Em atendimento, Não lido.',
          },
          {
            title: 'Acesso após tolerância (1ª consulta)',
            detail:
              'Avise o encerramento, note "paciente acessou após o prazo de tolerância", transfira para Reagendamento (Resp. Andreia) e deixe como Não lido.',
          },
        ],
        callout:
          'Em toda transferência de falta ou pós-tolerância, mantenha obrigatoriamente como Não lido.',
        durationSec: 10,
      },
      {
        id: 's4',
        title: '04. Sem receita (Retorno) e histórico no CRM',
        screenLabel: 'Todas as consultas › Ver histórico · Bianca',
        narration:
          'Em consulta sem receita, cheque Ver histórico no CRM; confirmado sem receita no retorno, envie /sem receita e transfira para Pós-vendas Recorrência com Bianca.',
        visualType: 'crm',
        highlights: ['Ver histórico no CRM', 'Nota + /sem receita', 'Pós-vendas → Bianca'],
        topics: [
          {
            title: 'Consultar Ver histórico e documentos pré-consulta',
            detail:
              'No CRM › Todas as consultas › filtre médico › três pontinhos › Ver histórico (ex.: "Outros - retorno"). Documentos pré-consulta vão direto ao médico.',
          },
          {
            title: 'Sem receita confirmado → Pós-vendas Recorrência',
            detail:
              'Salve nota "sem receita, consulta de retorno", envie /sem receita, Dept "Pós-vendas → Recorrência", Resp. Bianca, Status Em atendimento e deixe Não lido.',
          },
        ],
        callout:
          'Sempre valide no Ver histórico se é "Outros - retorno" antes de direcionar para a Bianca.',
        durationSec: 10,
      },
      {
        id: 's5',
        title: '05. Queda do CFM e atraso na emissão de receita',
        screenLabel: 'Contingência CFM · /24 horas · /site fora · Trello',
        narration:
          'Em queda do CFM ou atraso na receita, mantenha o status Aguardando, informe o paciente com /24 horas ou /site fora e escale no Trello se demorar.',
        visualType: 'crm',
        highlights: ['Status: Aguardando', '/24 horas ou /site fora', 'Demora → Trello + Nota'],
        topics: [
          {
            title: 'Manter Aguardando e orientar com /24 horas ou /site fora',
            detail:
              'Quando o CFM cair ou a receita atrasar, deixe em Aguardando e dispare o atalho correspondente mantendo o paciente tranquilo.',
          },
          {
            title: 'Escalar demora prolongada no Trello',
            detail:
              'Se o documento demorar além do normal, registre na nota interna e abra/acompanhe o card no Trello de receitas pendentes.',
          },
        ],
        callout:
          'Não feche o chat enquanto houver instabilidade no CFM ou receita pendente de entrega.',
        durationSec: 10,
      },
    ],
  },

  medicos: {
    key: 'medicos',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Suporte aos Médicos (Manual V4)',
    subtitle:
      '5 slides detalhados · Saudação, regra dos 5 min e proibições, ausência (Lya/Fanie), Trello automático e Gestão.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'm1',
        title: '01. Acesso à fila Médicos e saudação de plantão',
        screenLabel: 'ClickChat › Departamentos › Médicos',
        narration:
          'Busque Médicos em Departamentos, abra o nome do profissional com saudação no início do plantão e despedida ao fim, e cruze o CRM antes de responder.',
        visualType: 'medicos',
        highlights: ['Depto: Médicos', 'Saudação e despedida', 'Cruzar CRM + Paciente'],
        topics: [
          {
            title: 'Abertura e fechamento de plantão',
            detail:
              'Acesse Departamentos → Médicos → nome do médico; envie a saudação padronizada ao iniciar o plantão e despedida educada ao encerrar.',
          },
          {
            title: 'Validar CRM e chat do paciente antes de responder',
            detail:
              'Confira sempre na aba Consultas ao vivo do CRM e no chat do paciente se há problema técnico (usando /acesso) antes de dar baixa.',
          },
        ],
        callout:
          'Nunca responda ao médico no achismo antes de checar o status ao vivo no CRM e o chat do paciente.',
        durationSec: 10,
      },
      {
        id: 'm2',
        title: '02. Regra rigorosa dos 05 minutos e proibições',
        screenLabel: 'Tolerância 05 min · Proibições Google Meet',
        narration:
          'Monitore os 5 minutos para reenviar link em instabilidade. É proibido enviar Google Meet ou pedir acesso ao médico após o minuto 05 sem pedido expresso.',
        visualType: 'medicos',
        highlights: ['Monitorar 5 min', 'Proibido Meet após 05m', 'Não insistir em recusa'],
        topics: [
          {
            title: 'Acompanhar os 5 minutos de tolerância',
            detail:
              'Dê suporte rápido para novo link em caso de instabilidade dentro dos 5 minutos. Até o minuto 05 sem o médico entrar, envie mensagem e LIGUE.',
          },
          {
            title: 'Proibições após o minuto 05 / 06',
            detail:
              'PROIBIDO: não enviar Google Meet após o min 05 (salvo pedido expresso do médico), não pedir acesso após min 05/06 e não insistir se o médico disser que não consegue atender.',
          },
        ],
        callout:
          'Respeite o limite do minuto 05/06: jamais envie Meet ou pressione acesso sem pedido expresso.',
        durationSec: 10,
      },
      {
        id: 'm3',
        title: '03. Ausência no minuto 10 e report no formulário (Lya / Fanie)',
        screenLabel: 'Minuto 10 · Formulário de Report (Lya / Fanie)',
        narration:
          'No minuto 10 sem o médico, avise o Acompanhamento para reagendar; em 2 consultas seguidas sem acesso, suba o report via formulário no portal para as gestoras acompanharem.',
        visualType: 'medicos',
        highlights: ['Min 05: msg + LIGAR', 'Min 10: avisar Acompanhamento', 'Report via formulário'],
        topics: [
          {
            title: 'Fluxo do Minuto 05 ao Minuto 10',
            detail:
              'Até o min 05 sem entrada: mensagem + ligação. Persistindo no min 10: avise o Acompanhamento aos pacientes para reagendar o paciente.',
          },
          {
            title: '2 consultas sem acesso → report via formulário',
            detail:
              'Acumulando 2 consultas seguidas sem acesso, suba o report via formulário no portal: as gestoras (Lya ou Fanie) verificam diretamente se o médico acessou ou não.',
          },
        ],
        callout:
          'Registre horário da ligação e resposta do médico na nota interna dos dois atendimentos.',
        durationSec: 10,
      },
      {
        id: 'm4',
        title: '04. Receitas no CRM, Trello e report via formulário',
        screenLabel: 'CRM Validação · Trello · Formulário no Portal',
        narration:
          'Valide no CRM se a receita não está pendente de validação; ao subir o report via formulário no portal, as gestoras conseguem verificar se a receita ainda não foi encaminhada.',
        visualType: 'medicos',
        highlights: ['Checar pendente no CRM', '4 colunas do Trello', 'Report via formulário no portal'],
        topics: [
          {
            title: 'Validação no CRM antes de marcar Concluído',
            detail:
              'Confira se a receita não consta como "pendente de validação" no CRM; estando validada, confirme recebimento no ClickChat e marque Concluído.',
          },
          {
            title: 'Trello e report via formulário no portal',
            detail:
              'Colunas: A solicitar → Solicitado ao médico → Médico cobrado → Passado para as gestoras. Suba o report via formulário no portal para as gestoras conferirem acessos e receitas não encaminhadas.',
          },
        ],
        callout:
          'Ao subir o report via formulário no portal, as gestoras conseguem checar acesso às consultas e receitas ainda não encaminhadas.',
        durationSec: 10,
      },
      {
        id: 'm5',
        title: '05. Direcionamentos: Solicitações vs Time de Gestão',
        screenLabel: 'Brenda / Michele · WhatsApp (21) 3955-2521',
        narration:
          'Dúvidas de Solicitações devem ser respondidas dentro da própria solicitação com Brenda ou Michele; agenda, Nota Fiscal e pagamentos vão para o Time de Gestão.',
        visualType: 'medicos',
        highlights: ['Solicitação: nunca no chat', 'Brenda · Michele', 'Gestão (21) 3955-2521'],
        topics: [
          {
            title: 'Solicitações: responder dentro do sistema (nunca no chat)',
            detail:
              'Qualquer dúvida de Solicitações Médicas deve ser respondida dentro da própria solicitação com Brenda ou Michele — jamais pelo chat.',
          },
          {
            title: 'Agenda, Nota Fiscal e pagamentos → Time de Gestão',
            detail:
              'Solicitações médicas de abertura/fechamento de agenda, Nota Fiscal ou repasses: direcione para o WhatsApp (21) 3955-2521.',
          },
        ],
        callout:
          'Nunca trate abertura de agenda ou pagamentos médicos pelo chat de suporte operacional.',
        durationSec: 10,
      },
    ],
  },

  solicitacoes: {
    key: 'solicitacoes',
    version: OFFICIAL_VIDEO_VERSION,
    title: 'Videoaula · Solicitações Médicas (Guia Oficial)',
    subtitle:
      '5 slides detalhados · Nova consulta vs solicitação (casos), motivos (COA + Nota Fiscal), prazos úteis e revisão.',
    totalLabel: '5 slides · ~50s',
    scenes: [
      {
        id: 'k1',
        title: '01. Regras: Nova consulta, Atenção e Proibido',
        screenLabel: 'Solicitações · Análise caso a caso',
        narration:
          'Troca de medicamento e associação normalmente exigem nova consulta, variando conforme cada caso; aumento de quantidade só antes da venda, e negativa médica nunca pode ser refeita.',
        visualType: 'kanban',
        highlights: ['Troca/Associação: caso a caso', 'Aumento: antes da venda', 'Negativa: não refazer'],
        topics: [
          {
            title: 'Troca de medicamento e associação: avaliar caso a caso',
            detail:
              'Solicitações de troca de medicamento e associação em regra exigem nova consulta (tem casos e casos — valide antes de abrir). Aumento de quantidade só ANTES da venda; em negativa médica, NÃO refaça.',
          },
          {
            title: 'Proibições absolutas sem coordenação',
            detail:
              'Proibido: renovação sem consulta (fazer retorno), aumentar validade > 1 mês, troca de titularidade e unificação de receitas (salvo coordenação).',
          },
        ],
        callout:
          'Troca de medicamento e associação têm casos e casos (geralmente nova consulta); negativa médica nunca se reabre.',
        durationSec: 10,
      },
      {
        id: 'k2',
        title: '02. Mapa de motivos e anexos obrigatórios',
        screenLabel: 'CRM › Solicitações · COA + Catálogo · Nota Fiscal',
        narration:
          'Escolha o motivo exato entre cadastrais, conformidade, farmacológicos e Nota Fiscal; quando liberada no caso, associação exige COA e Catálogo técnico, e Nota Fiscal exige e-mail, endereço e CEP.',
        visualType: 'kanban',
        highlights: ['Cadastral & Conformidade', 'Associação: COA + Catálogo', 'NF: E-mail + Endereço + CEP'],
        topics: [
          {
            title: 'Cadastrais e Conformidade no CRM',
            detail:
              'Cadastrais: Ajuste de nome, Alteração cadastral, Incluir CPF. Conformidade: Receita incompleta (falta mg/mL, posologia, assinatura/CRM), Receita incorreta, Traduzir receita.',
          },
          {
            title: 'Farmacológicas, Associação e Nota Fiscal',
            detail:
              'Quando liberada no caso, Troca para associação EXIGE anexar COA + Catálogo técnico. Nota Fiscal EXIGE E-mail + Endereço completo + CEP. Outros cobre prontuário e declarações.',
          },
        ],
        callout:
          'Falta de COA + Catálogo técnico na associação ou de CEP na Nota Fiscal trava a solicitação.',
        durationSec: 10,
      },
      {
        id: 'k3',
        title: '03. Prazos em dias úteis e ordem do Kanban',
        screenLabel: 'Em atraso → Intervenção → Pendente · Prioridade 24h',
        narration:
          'Siga a fila Em atraso, Intervenção e Pendente. Dúvida pós-consulta e ajuste de receita têm 3 dias úteis; prontuário ou relatório têm 5 dias úteis; prioridade de 24h exige motivo real.',
        visualType: 'kanban',
        highlights: ['Dúvida / Ajuste: 3d úteis', 'Prontuário: 5d úteis', 'Tag Prioridade (24h)'],
        topics: [
          {
            title: 'Prazos oficiais em dias úteis',
            detail:
              'Dúvida pós-consulta: 3 dias úteis. Ajuste de receita: 3 dias úteis. Envio de prontuário ou relatório médico: 5 dias úteis.',
          },
          {
            title: 'Ordem Kanban e Tag de prioridade (até 24h)',
            detail:
              'Trabalhe na ordem Em atraso → Intervenção → Pendente. Só aplique tag de prioridade (até 24h) com justificativa real.',
          },
        ],
        callout:
          'Sempre zere Em atraso e Intervenção antes de iniciar cards novos na coluna Pendente.',
        durationSec: 10,
      },
      {
        id: 'k4',
        title: '04. Modelos padronizados e proibição de dose',
        screenLabel: 'Descrição Padronizada · Nunca orientar posologia',
        narration:
          'Use os modelos padronizados colocando Nome e CPF na Nota Fiscal; em prontuário, ajuste ou associação só peça correção de nome ou CPF se o paciente solicitar.',
        visualType: 'kanban',
        highlights: ['NF: Nome + CPF', 'Ajuste: só se pedido', 'Zero orientação de dose'],
        topics: [
          {
            title: 'Regras dos modelos padronizados',
            detail:
              'Na Nota Fiscal inclua Nome e CPF. Em Prontuário, Ajuste ou Associação, só inclua correção de nome/CPF caso o paciente tenha solicitado.',
          },
          {
            title: 'Proibido orientar posologia por conta própria',
            detail:
              'Jamais estime gotas, mg ou substituições no chat: abra o card vinculando o médico e os anexos completos.',
          },
        ],
        callout:
          'Mesmo atendentes experientes nunca podem orientar posologia ou troca terapêutica sem o médico.',
        durationSec: 10,
      },
      {
        id: 'k5',
        title: '05. Conferência em Intervenção, entrega e Concluído',
        screenLabel: 'Intervenção › Conferência › Chat › Concluído',
        narration:
          'Quando o médico responder em Intervenção, confira legibilidade e dados da receita antes de enviar no chat, salve a nota interna e só então mova para Concluído.',
        visualType: 'kanban',
        highlights: ['Checar legibilidade', 'Entregar no WhatsApp', 'Nota + Concluído'],
        topics: [
          {
            title: 'Conferir legibilidade em Intervenção',
            detail:
              'Abra o arquivo devolvido e valide nome, produto, concentração, posologia, assinatura e CRM antes de encaminhar; devolva se estiver confuso.',
          },
          {
            title: 'Entregar ao paciente, salvar Nota e concluir',
            detail:
              'Envie o documento no chat do paciente garantindo abertura correta, registre na nota interna e mova o card para Concluído.',
          },
        ],
        callout:
          'Card só entra em Concluído após conferência visual completa e entrega confirmada ao paciente.',
        durationSec: 10,
      },
    ],
  },
};
