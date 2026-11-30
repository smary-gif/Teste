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

export interface SubsectorVideoScript {
  key: string;
  title: string;
  subtitle: string;
  totalLabel: string;
  externalVideoUrl?: string;
  scenes: SubsectorVideoScene[];
}

export const SUBSECTOR_VIDEOS: Record<string, SubsectorVideoScript> = {
  geral: {
    key: 'geral',
    title: 'Videoaula · Chat geral',
    subtitle: '4 slides detalhados · Triagem, Negociação, encaminhamento entre filas e nota final.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 'g1',
        title: '01. Filtrar fila e ler o histórico',
        screenLabel: 'ClickChat · Departamento: Chat geral',
        narration:
          'Selecione Chat geral na barra esquerda e leia todo o histórico do paciente antes de responder.',
        visualType: 'chat',
        highlights: ['Filtrar Chat geral', 'Ler histórico todo', 'Identificar pedido'],
        topics: [
          {
            title: 'Selecionar departamento Chat geral',
            detail: 'Nos filtros à esquerda, clique em Departamentos → Chat geral e abra o chat mais antigo sem resposta.',
          },
          {
            title: 'Ler histórico completo antes de digitar',
            detail: 'Role as mensagens anteriores e notas do sistema para não repetir perguntas já respondidas pelo paciente.',
          },
        ],
        callout: 'Nunca responda no automático antes de conferir se o tema pertence a outro subsetor.',
        durationSec: 8,
      },
      {
        id: 'g2',
        title: '02. Checar Negociação e Entregas',
        screenLabel: 'Negociação · Entregas, Links e NFS-e',
        narration:
          'Abra a Negociação para conferir rastreio de entregas, Nota Fiscal e datas de consulta antes de dar prazo.',
        visualType: 'chat',
        highlights: ['Abrir Negociação', 'Aba Entregas / Rastreio', 'Links e NFS-e'],
        topics: [
          {
            title: 'Acessar Negociação / Extensão CRM',
            detail: 'No topo direito ou na Extensão CRM, consulte pagamentos, consultas e pedidos em um só lugar.',
          },
          {
            title: 'Conferir Rastreio e Nota Fiscal',
            detail: 'Na aba Entregas veja código de rastreio e status; em Links e Nota Fiscal baixe ou reenvie a NFS-e.',
          },
        ],
        callout: 'Consultas, entregas e Notas Fiscais ficam centralizadas dentro da Negociação.',
        durationSec: 8,
      },
      {
        id: 'g3',
        title: '03. Responder ou encaminhar ao setor certo',
        screenLabel: 'Detalhes do Paciente · Botão Departamento',
        narration:
          'Dúvidas gerais e pedidos você responde aqui; remarcações, laudos ou doses vão pelo botão Departamento.',
        visualType: 'chat',
        highlights: ['Dúvida geral → responder', 'Assunto clínico → Solicitações', 'Remarcar → Reagendamento'],
        topics: [
          {
            title: 'Responder dúvidas administrativas no chat',
            detail: 'Passe informações claras usando somente dados confirmados em Negociação ou Atributos.',
          },
          {
            title: 'Encaminhar pelo botão Departamento',
            detail: 'Reagendamento, receita, laudo ou posologia devem ser transferidos na hora para a fila responsável.',
          },
        ],
        callout: 'Dúvidas de gotas, dose ou ajuste clínico nunca são respondidas no chat: encaminhe para Solicitações.',
        durationSec: 8,
      },
      {
        id: 'g4',
        title: '04. Salvar nota interna e marcar Resolvido',
        screenLabel: 'Compositor / Painel Notas · Status Resolvido',
        narration:
          'Registre na nota interna o que foi verificado e só depois altere o status para Resolvido.',
        visualType: 'chat',
        highlights: ['Ícone caderno (Nota Interna)', 'Registrar desfecho', 'Status: Resolvido'],
        topics: [
          {
            title: 'Usar o botão de Nota Interna (caderno)',
            detail: 'Anote canal utilizado, o que foi conferido na Negociação e o encaminhamento ou solução aplicada.',
          },
          {
            title: 'Alterar Status para Resolvido',
            detail: 'Com a nota salva e zero pendência aberta, mude o status no atendimento para Resolvido.',
          },
        ],
        callout: 'Atendimento encerrado sem nota interna reprova na auditoria de qualidade.',
        durationSec: 8,
      },
    ],
  },

  agendamento: {
    key: 'agendamento',
    title: 'Videoaula · Agendamento',
    subtitle: '4 slides detalhados · Histórico, regra Hoje vs Liderança, /importante e Confirmação.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 'a1',
        title: '01. Validar 1ª consulta vs Recorrência',
        screenLabel: 'Negociação / Extensão CRM · Consultas',
        narration:
          'Abra a Negociação para confirmar se é primeira consulta ou recorrência e priorize o mesmo médico no retorno.',
        visualType: 'agendamento',
        highlights: ['Primeira consulta', 'Recorrência', 'Manter mesmo médico'],
        topics: [
          {
            title: 'Checar histórico de consultas pagas',
            detail: 'Na ClickCannabis existem apenas Primeira consulta e Recorrência (nunca gratuita ou cortesia).',
          },
          {
            title: 'Priorizar médico do acompanhamento',
            detail: 'Em retorno, ofereça primeiro horários com o mesmo médico da consulta realizada anteriormente.',
          },
        ],
        callout: 'Conferir o histórico evita agendar primeira consulta para quem já é paciente recorrente.',
        durationSec: 8,
      },
      {
        id: 'a2',
        title: '02. Regra da agenda: Hoje vs Liderança',
        screenLabel: 'Agenda Médica · Regra de Abertura',
        narration:
          'A agenda do médico abre somente para Hoje; outra data exige solicitação à Liderança ou data liberada.',
        visualType: 'agendamento',
        highlights: ['Agenda aberta: Hoje', 'Outro dia: Liderança', 'Data específica liberada'],
        topics: [
          {
            title: 'Horários abertos apenas para Hoje',
            detail: 'Os horários livres padrão aparecem exclusivamente para o dia atual dentro do modal de agendamento.',
          },
          {
            title: 'Outra data: acionar Liderança',
            detail: 'Se o paciente pedir outro dia, solicite liberação para Katlen Pfeifer, Stephanye ou Iris (ou use data liberada).',
          },
        ],
        callout: 'Não prometa horário futuro sem antes validar a abertura de agenda com a Liderança.',
        durationSec: 8,
      },
      {
        id: 'a3',
        title: '03. Confirmar horário e enviar /importante',
        screenLabel: 'ClickChat · Atalho /importante',
        narration:
          'Assim que confirmar o horário no sistema, dispare imediatamente /importante com a regra de 5 minutos e 2 horas.',
        visualType: 'agendamento',
        highlights: ['Reservar horário', 'Disparar /importante', '5 min e regra 2h'],
        topics: [
          {
            title: 'Confirmar reserva e disparar /importante',
            detail: 'Digite /importante logo após agendar para formalizar as regras oficiais direto no WhatsApp do paciente.',
          },
          {
            title: 'Reforçar tolerância de 5 min e aviso de 2h',
            detail: 'Deixe claro que a tolerância de entrada é 5 minutos e reagendamento sem custo exige 2 horas de aviso.',
          },
        ],
        callout: 'O /importante protege a clínica e deixa o paciente ciente das regras desde o início.',
        durationSec: 8,
      },
      {
        id: 'a4',
        title: '04. Anotar dados e encaminhar à Confirmação',
        screenLabel: 'Notas Internas · Departamento',
        narration:
          'Salve médico, data e horário na nota interna e transfira o chat para Confirmação em andamento.',
        visualType: 'agendamento',
        highlights: ['Nota: médico + hora', 'Botão Departamento', 'Confirmação em andamento'],
        topics: [
          {
            title: 'Registrar médico, data e hora na nota',
            detail: 'Salve na nota interna o profissional escolhido, dia e horário exato confirmado com o paciente.',
          },
          {
            title: 'Mudar Departamento para Confirmação',
            detail: 'No seletor Departamento, transfira imediatamente para "Confirmação em andamento".',
          },
        ],
        callout: 'Nunca deixe um agendamento concluído parado na fila de Agendamento.',
        durationSec: 8,
      },
    ],
  },

  reagendamento: {
    key: 'reagendamento',
    title: 'Videoaula · Reagendamento',
    subtitle: '5 slides detalhados · Regra das 2h (/devido), Hoje vs Outro dia, troca de médico, links e nota.',
    totalLabel: '5 slides · ~40s',
    scenes: [
      {
        id: 'r1',
        title: '01. Avaliar prazo pela regra das 2 horas',
        screenLabel: 'Negociação · Antecedência ≥ 2h vs < 2h',
        narration:
          'Cheque o horário original: com 2 horas ou mais de aviso é gratuito; abaixo de 2 horas ou falta, envie /devido.',
        visualType: 'reagendamento',
        highlights: ['≥ 2h: sem custo', '< 2h ou falta: /devido', 'Isenção só Liderança'],
        topics: [
          {
            title: 'Aviso prévio ≥ 2h: reagendamento gratuito',
            detail: 'Compare a hora atual com o horário da consulta na Negociação; faltando 2h ou mais, prossiga sem taxa.',
          },
          {
            title: 'Menos de 2h ou falta: enviar /devido',
            detail: 'Abaixo de 2h ou após falta, dispare /devido e aguarde novo pagamento antes de confirmar nova vaga.',
          },
        ],
        callout: 'Nunca libere isenção informal abaixo de 2 horas sem autorização da Liderança.',
        durationSec: 8,
      },
      {
        id: 'r2',
        title: '02. Escolher agenda: Hoje vs Outro dia',
        screenLabel: 'Reagendar Consulta · Hoje vs Solicitação',
        narration:
          'Use horários abertos de Hoje ou clique em Outro dia para enviar solicitação à Liderança ou escolher data liberada.',
        visualType: 'reagendamento',
        highlights: ['Agenda de Hoje', 'Outro dia: Liderança', 'Data específica liberada'],
        topics: [
          {
            title: 'Horários abertos de Hoje',
            detail: 'Se o paciente puder hoje, selecione o novo horário diretamente na grade visível do modal Reagendar.',
          },
          {
            title: 'Outro dia: solicitação à Liderança',
            detail: 'Precisando de outro dia, selecione a data desejada e envie solicitação à Liderança (ou use data liberada).',
          },
        ],
        callout: 'O sistema bloqueia a confirmação em outro dia até liberação ou solicitação à Liderança.',
        durationSec: 8,
      },
      {
        id: 'r3',
        title: '03. Trocar o médico durante o reagendamento',
        screenLabel: 'Reagendar Consulta · Alterar Médico',
        narration:
          'Se o médico atual estiver sem vaga, altere o profissional dentro do reagendamento com aceite do paciente.',
        visualType: 'reagendamento',
        highlights: ['Selecionar novo médico', 'Ver novos horários', 'Confirmar aceite'],
        topics: [
          {
            title: 'Alterar médico no próprio modal',
            detail: 'Troque o campo Médico na janela de reagendamento para carregar os horários livres de outro profissional.',
          },
          {
            title: 'Validar aceite antes de salvar',
            detail: 'Confirme sempre com o paciente no chat se ele concorda com a troca de médico antes de concluir.',
          },
        ],
        callout: 'Nunca troque o médico da consulta sem confirmação explícita do paciente no chat.',
        durationSec: 8,
      },
      {
        id: 'r4',
        title: '04. Enviar link da sala, convidado ou NFS-e',
        screenLabel: 'Menu da Consulta · Links e Nota Fiscal',
        narration:
          'Encaminhe o novo link da consulta, link de convidado para acompanhante ou Notas Fiscais R$ 45 + R$ 5.',
        visualType: 'reagendamento',
        highlights: ['Link de consulta', 'Link de convidado', 'NFS-e R$ 45 + R$ 5'],
        topics: [
          {
            title: 'Link de acesso e Link de convidado',
            detail: 'Envie o link atualizado da consulta pelo menu; se houver acompanhante, mande o Link de convidado.',
          },
          {
            title: 'Reenviar NFS-e (Médico R$ 45 + Click R$ 5)',
            detail: 'Se solicitado, encaminhe as duas Notas Fiscais da consulta pela aba Links e Nota Fiscal.',
          },
        ],
        callout: 'Para acompanhantes use apenas o Link de convidado; jamais envie o link exclusivo do médico.',
        durationSec: 8,
      },
      {
        id: 'r5',
        title: '05. Registrar nota completa e marcar Resolvido',
        screenLabel: 'Notas Internas · Status Resolvido',
        narration:
          'Anote novo dia, horário, médico e aplicação da regra de 2 horas na nota interna e conclua como Resolvido.',
        visualType: 'reagendamento',
        highlights: ['Novo horário + médico', 'Regra de 2h anotada', 'Status: Resolvido'],
        topics: [
          {
            title: 'Documentar desfecho na nota interna',
            detail: 'Registre data, hora, médico anterior/atual, regra das 2h (com ou sem custo) e links reenviados.',
          },
          {
            title: 'Encerrar atendimento no status',
            detail: 'Mude o status para Resolvido e confira se a Confirmação recebeu a consulta atualizada.',
          },
        ],
        callout: 'Histórico completo garante rastreabilidade para Confirmação e Suporte.',
        durationSec: 8,
      },
    ],
  },

  confirmacao: {
    key: 'confirmacao',
    title: 'Videoaula · Confirmação (4.1 a 4.4)',
    subtitle: '4 slides detalhados · Filtro sem tag Confirmadas, /importante, régua 4.1–4.3 e etapa ativa 4.4.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 'c1',
        title: '01. Localizar pendentes em Todas as consultas',
        screenLabel: 'Consultas · Remover tag Confirmadas',
        narration:
          'Acesse Todas as consultas, remova a tag Confirmadas no X, filtre dia e hora e exiba 50 linhas por página.',
        visualType: 'confirmacao',
        highlights: ['X na tag Confirmadas', 'Filtrar data e hora', '50 linhas por página'],
        topics: [
          {
            title: 'Remover a tag Status: Confirmadas',
            detail: 'Clique no X da tag verde Confirmadas para revelar todas as consultas que ainda não confirmaram.',
          },
          {
            title: 'Filtrar turno + ajustar para 50 linhas',
            detail: 'Aplique filtro de data e janela de horário e aumente a paginação para 50 linhas por página.',
          },
        ],
        callout: 'Manter a tag Confirmadas ativa oculta justamente os pacientes com maior risco de falta!',
        durationSec: 8,
      },
      {
        id: 'c2',
        title: '02. Acessar chat, checar Anamnese e /importante',
        screenLabel: 'Menu ⋮ · Acessar chat · /importante',
        narration:
          'Nos 3 pontinhos da consulta, clique em Acessar chat, cheque a anamnese e reforce com /importante.',
        visualType: 'confirmacao',
        highlights: ['Menu ⋮ → Acessar chat', 'Conferir Anamnese', 'Enviar /importante'],
        topics: [
          {
            title: 'Abrir conversa pelo menu ⋮',
            detail: 'Na linha da consulta pendente, clique nos três pontinhos e selecione Acessar chat.',
          },
          {
            title: 'Verificar Anamnese + disparar /importante',
            detail: 'Confirme nos atributos/diálogos se a anamnese foi respondida e reforce as regras com /importante.',
          },
        ],
        callout: 'Paciente sem anamnese preenchida atrasa o atendimento médico na hora da consulta.',
        durationSec: 8,
      },
      {
        id: 'c3',
        title: '03. Acompanhar régua 4.1 a 4.3 e enviar /confirmacao',
        screenLabel: 'Lembretes · Véspera → 07:00 → 2h → 10 min',
        narration:
          'Siga os marcos 4.1 véspera, 4.2 às 07:00 e 2h antes, e 4.3 link 10 min antes; confirmou, envie /confirmacao.',
        visualType: 'confirmacao',
        highlights: ['4.1 Véspera · 4.2 07:00/2h', '4.3 Link 10 min antes', 'Enviar /confirmacao'],
        topics: [
          {
            title: 'Marcos automáticos 4.1, 4.2 e 4.3',
            detail: '4.1 Véspera; 4.2 Lembrete 07:00 e preparo câmera 2h antes; 4.3 Link da sala 10 min antes.',
          },
          {
            title: 'Responder com /confirmacao',
            detail: 'Assim que o paciente confirmar presença no chat, dispare imediatamente o atalho /confirmacao.',
          },
        ],
        callout: 'Sem /confirmacao registrado, o próximo turno trata o paciente como pendente.',
        durationSec: 8,
      },
      {
        id: 'c4',
        title: '04. Confirmação ativa (4.4) e ida para Em andamento',
        screenLabel: 'Etapa 4.4 · Ligação e Pedido de Contato',
        narration:
          'Sem resposta no dia, ligue na etapa 4.4, envie pedido de contato no WhatsApp e anote cada tentativa na nota.',
        visualType: 'confirmacao',
        highlights: ['Ligar ativamente (4.4)', 'Pedido de contato', 'Nota + Em andamento'],
        topics: [
          {
            title: 'Ligação ativa + Pedido de contato',
            detail: 'Ligue para o telefone do paciente; se não atender, mande pedido de contato pelo WhatsApp.',
          },
          {
            title: 'Registrar tentativas e passar aos 10 min',
            detail: 'Anote hora e canal na nota interna; 10 min antes o chat segue para Em andamento.',
          },
        ],
        callout: 'Registrar as tentativas protege a próxima atendente e reduz faltas na agenda.',
        durationSec: 8,
      },
    ],
  },

  andamento: {
    key: 'andamento',
    title: 'Videoaula · Suporte aos pacientes',
    subtitle: '4 slides detalhados · Acesso com /acesso, CRM Aguardando (/aguarde), atraso (/aguarde2) e /faltou.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 's1',
        title: '01. Validar entrada na sala com /acesso',
        screenLabel: 'Em andamento · Atalho /acesso',
        narration:
          'Dez minutos antes, envie /acesso e oriente o paciente a liberar câmera e microfone antes de entrar.',
        visualType: 'crm',
        highlights: ['Enviar /acesso', 'Liberar câmera e áudio', 'Abrir no Chrome/Safari'],
        topics: [
          {
            title: 'Enviar /acesso após disparo do link',
            detail: 'Confirme se o paciente recebeu o link 10 min antes e se já clicou para abrir a videoconsulta.',
          },
          {
            title: 'Permitir câmera, microfone e navegador',
            detail: 'Peça para tocar em "Permitir" câmera/áudio; se travar no celular, abra direto no Chrome ou Safari.',
          },
        ],
        callout: 'Grande parte das faltas aparentes é apenas bloqueio de permissão de câmera no celular.',
        durationSec: 8,
      },
      {
        id: 's2',
        title: '02. Mover card no CRM para Aguardando',
        screenLabel: 'CRM · Em andamento → Aguardando',
        narration:
          'Paciente entrou na sala? Envie /aguarde, salve a nota "Consulta em andamento" e mude para Aguardando no CRM.',
        visualType: 'crm',
        highlights: ['Enviar /aguarde', 'Nota Consulta em andamento', 'Status: Aguardando'],
        topics: [
          {
            title: 'Enviar /aguarde e abrir Extensão CRM',
            detail: 'Assim que o paciente confirmar que está na sala, envie /aguarde e abra o card pelo CRM à direita.',
          },
          {
            title: 'Salvar nota e mover para Aguardando',
            detail: 'Registre "Consulta em andamento" na nota interna e altere o status/coluna para Aguardando.',
          },
        ],
        callout: 'CRM atualizado informa médicos e colegas em tempo real quem já está conectado.',
        durationSec: 8,
      },
      {
        id: 's3',
        title: '03. Médico atrasou? Use /aguarde2 em Aguardando',
        screenLabel: 'CRM · Coluna Aguardando · /aguarde2',
        narration:
          'Se o paciente já espera em sala e o médico atrasou na consulta anterior, envie /aguarde2 e alinhe no Suporte aos médicos.',
        visualType: 'crm',
        highlights: ['Coluna Aguardando', 'Enviar /aguarde2', 'Alinhar previsão médica'],
        topics: [
          {
            title: 'Disparar /aguarde2 no chat do paciente',
            detail: 'Pelo card em Aguardando no CRM, envie /aguarde2 tranquilizando o paciente sobre o breve atraso.',
          },
          {
            title: 'Checar previsão no Suporte aos médicos',
            detail: 'Confirme com o médico quantos minutos faltam para encerrar o atendimento anterior.',
          },
        ],
        callout: 'Comunicação rápida tranquiliza o paciente e evita desistência na sala de espera.',
        durationSec: 8,
      },
      {
        id: 's4',
        title: '04. Tolerância de 5 minutos e comando /faltou',
        screenLabel: 'CRM · Coluna Faltou · /faltou',
        narration:
          'Após 5 minutos sem entrada nem resposta, salve a nota de falta com ou sem custo e envie /faltou.',
        visualType: 'crm',
        highlights: ['Tolerância 5 min', 'Nota com/sem custo', 'Enviar /faltou'],
        topics: [
          {
            title: 'Checar chat antes de marcar falta',
            detail: 'Aguarde 5 min completos e confirme se não há pedido de ajuda técnica no chat ou com o médico.',
          },
          {
            title: 'Nota de falta + /faltou (e /devido se voltar)',
            detail: 'Anote falta com ou sem custo e envie /faltou; se voltar depois pedindo horário, envie /devido.',
          },
        ],
        callout: 'Caso o paciente volte pedindo novo horário depois da falta, aplique /devido.',
        durationSec: 8,
      },
    ],
  },

  medicos: {
    key: 'medicos',
    title: 'Videoaula · Suporte aos médicos',
    subtitle: '4 slides detalhados · Prioridade de plantão, cruzar CRM + chat, atrasos (/aguarde2) e nota dupla.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 'm1',
        title: '01. Priorizar solicitação do médico ao vivo',
        screenLabel: 'ClickChat · Suporte aos médicos',
        narration:
          'Atenda o departamento Suporte aos médicos com prioridade imediata identificando médico, horário e paciente citado.',
        visualType: 'medicos',
        highlights: ['Fila Suporte médicos', 'Identificar paciente/hora', 'Resposta ágil'],
        topics: [
          {
            title: 'Resposta prioritária em tempo real',
            detail: 'O médico está em plantão ativo aguardando suporte; responda rapidamente sem deixar a agenda travar.',
          },
          {
            title: 'Identificar paciente e horário na agenda',
            detail: 'Confira na mensagem ou na agenda médica qual é exatamente a consulta referida pelo profissional.',
          },
        ],
        callout: 'Nunca responda ao médico no achismo antes de checar o CRM e o chat do paciente.',
        durationSec: 8,
      },
      {
        id: 'm2',
        title: '02. Cruzar CRM e Chat do paciente',
        screenLabel: 'CRM + Chat do paciente',
        narration:
          'Antes de confirmar ausência ao médico, verifique o CRM e o chat do paciente; se houver erro técnico, use /acesso.',
        visualType: 'medicos',
        highlights: ['Checar coluna CRM', 'Ler chat do paciente', 'Acionar /acesso'],
        topics: [
          {
            title: 'Validar os dois lados antes de dar baixa',
            detail: 'Confira se o paciente já está em Aguardando no CRM ou relatando bloqueio de câmera/áudio no chat.',
          },
          {
            title: 'Destravar entrada e segurar o médico',
            detail: 'Havendo falha técnica, envie /acesso ao paciente e avise o médico para aguardar 2 minutos.',
          },
        ],
        callout: 'Cruzar os dois lados salva consultas que seriam encerradas por falha técnica simples.',
        durationSec: 8,
      },
      {
        id: 'm3',
        title: '03. Alinhar atrasos, encaixes e falta',
        screenLabel: 'Suporte aos médicos · /aguarde2',
        narration:
          'Com atraso médico, avise o paciente com /aguarde2 e combine claramente se segue esperando ou marca falta.',
        visualType: 'medicos',
        highlights: ['Atraso → /aguarde2', 'Confirmar espera/falta', 'Encaixes com aceite'],
        topics: [
          {
            title: 'Comunicar atrasos na sala com /aguarde2',
            detail: 'Se o médico atrasar, atualize imediatamente o paciente conectado na sala usando /aguarde2.',
          },
          {
            title: 'Fechar decisão objetiva de agenda',
            detail: 'Combine claramente com o médico: segue aguardando, marca falta ou autoriza encaixe de horário.',
          },
        ],
        callout: 'Comunicação direta entre suporte e médico mantém a agenda fluida durante todo o turno.',
        durationSec: 8,
      },
      {
        id: 'm4',
        title: '04. Nota dupla (médico + paciente) e Kanban',
        screenLabel: 'Notas Internas · Kanban · Resolvido',
        narration:
          'Registre o alinhamento nas notas do médico e do paciente, abra Solicitação se houver receita e marque Resolvido.',
        visualType: 'medicos',
        highlights: ['Nota nos 2 chats', 'Receita/laudo → Kanban', 'Status: Resolvido'],
        topics: [
          {
            title: 'Registrar nota interna nos dois chats',
            detail: 'Documente o combinado tanto no atendimento do médico quanto na ficha do paciente.',
          },
          {
            title: 'Abrir Kanban se houver receita ou laudo',
            detail: 'Surgindo ajuste de receita, posologia ou laudo pendente, abra card em Solicitações e encerre como Resolvido.',
          },
        ],
        callout: 'Nota nos dois chats evita retrabalho se outra atendente assumir o plantão.',
        durationSec: 8,
      },
    ],
  },

  solicitacoes: {
    key: 'solicitacoes',
    title: 'Videoaula · Solicitações (Kanban)',
    subtitle: '4 slides detalhados · Ordem de SLA, abertura com médico/anexo, revisão de receita e entrega.',
    totalLabel: '4 slides · ~32s',
    scenes: [
      {
        id: 'k1',
        title: '01. Priorizar as colunas por risco de SLA',
        screenLabel: 'Kanban · Em atraso → Intervenção → Pendente',
        narration:
          'Comece o turno atacando Em atraso (urgentes primeiro), depois Intervenção e só então os Pendentes novos.',
        visualType: 'kanban',
        highlights: ['1º Em atraso (urgentes)', '2º Intervenção', '3º Pendente'],
        topics: [
          {
            title: '1º Em atraso → 2º Intervenção',
            detail: 'Zere primeiro os cards urgentes em Em atraso e depois entregue os cards respondidos em Intervenção.',
          },
          {
            title: '3º Triagem dos novos em Pendente',
            detail: 'Somente após escoar atrasos e intervenções, trate os novos pedidos que entraram em Pendente.',
          },
        ],
        callout: 'Limpar cards novos ignorando atrasos antigos gera perda grave de SLA.',
        durationSec: 8,
      },
      {
        id: 'k2',
        title: '02. Abrir solicitação vinculada ao médico',
        screenLabel: 'Solicitações · Motivo e Anexos',
        narration:
          'Em pedidos de tradução, renovação, ajuste de receita ou laudo, vincule o médico responsável com anexos claros.',
        visualType: 'kanban',
        highlights: ['Traduzir / renovar receita', 'Dúvida de posologia', 'Vincular médico + anexo'],
        topics: [
          {
            title: 'Motivo exato + anexos obrigatórios',
            detail: 'Anexe receita/pedido anterior e descreva claramente a solicitação para evitar idas e voltas.',
          },
          {
            title: 'Proibido orientar posologia por conta',
            detail: 'Jamais oriente gotas, miligramas ou troca de concentração no chat sem resposta médica formal.',
          },
        ],
        callout: 'Mesmo veteranas nunca podem estimar gotas ou ajuste terapêutico por conta própria.',
        durationSec: 8,
      },
      {
        id: 'k3',
        title: '03. Validar legibilidade em Intervenção',
        screenLabel: 'Intervenção · Conferência de Documento',
        narration:
          'Quando o médico responder em Intervenção, confira se receita e posologia estão 100% legíveis antes de enviar.',
        visualType: 'kanban',
        highlights: ['Checar arquivo/legibilidade', 'Validar dados do paciente', 'Devolver se confuso'],
        topics: [
          {
            title: 'Conferir nome, produto, dose e assinatura',
            detail: 'Abra o documento devolvido e garanta que está completo, legível e para o paciente correto.',
          },
          {
            title: 'Devolver ao médico se houver dúvida',
            detail: 'Se continuar ambíguo ou ilegível, devolva ao médico pedindo esclarecimento antes de encaminhar.',
          },
        ],
        callout: 'Enviar receita errada ou posologia ambígua coloca o paciente em risco clínico.',
        durationSec: 8,
      },
      {
        id: 'k4',
        title: '04. Entregar no chat e mover para Concluído',
        screenLabel: 'Chat do paciente · Coluna Concluído',
        narration:
          'Envie os documentos conferidos no chat do paciente, salve na nota interna e mova o card para Concluído.',
        visualType: 'kanban',
        highlights: ['Entregar no chat', 'Salvar nota interna', 'Coluna: Concluído'],
        topics: [
          {
            title: 'Enviar retorno completo no WhatsApp',
            detail: 'Encaminhe os anexos validados no chat do paciente garantindo que todos abriram corretamente.',
          },
          {
            title: 'Nota interna + mover para Concluído',
            detail: 'Registre o envio na nota interna e só então mova o card no Kanban para a coluna Concluído.',
          },
        ],
        callout: 'Card só vai para Concluído depois que o paciente recebeu tudo corretamente.',
        durationSec: 8,
      },
    ],
  },
};
