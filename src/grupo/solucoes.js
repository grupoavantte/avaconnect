// Landing pages de solução, produto e comparativos (buscas de quem já sabe o que procura).

export const SOLUCOES = [
  { slug: 'ia-para-atendimento-no-whatsapp', nome: 'IA para atendimento no WhatsApp', t: 'IA para atendimento no WhatsApp | AVA Talk | Grupo Avantte',
    h1: 'Inteligência artificial para atender e vender no WhatsApp',
    sub: 'O AVA Talk atende, qualifica, vende pelo AvaShop, agenda e faz o pós-venda no número oficial da sua empresa.',
    dores: ['Mensagens sem resposta fora do horário', 'Vendedor preso em perguntas repetidas', 'Nenhum histórico centralizado'],
    passos: [['Atende como a sua melhor vendedora', 'Entende texto e áudio, consulta preços e produtos e conduz até o fechamento.'], ['CRM e agenda inclusos', 'Cada conversa vira negócio; reuniões e visitas marcadas na agenda.'], ['Humano quando precisa', 'Transfere com o histórico completo quando o caso pede decisão da equipe.']],
    p: ['talk'], faq: [['Usa a API oficial do WhatsApp?', 'Sim, com o número oficial da empresa.'], ['Atende também Instagram e site?', 'Sim, além de e-mail.']] },

  { slug: 'chatbot-ou-inteligencia-artificial', nome: 'Chatbot x IA', t: 'Chatbot ou inteligência artificial: qual a diferença? | Grupo Avantte',
    h1: 'Chatbot de menu ou inteligência artificial: qual usar?',
    sub: 'O chatbot de botões segue um roteiro fixo. A IA entende o que o cliente escreveu e resolve.',
    dores: ['Cliente desiste do menu "digite 1, 2 ou 3"', 'Perguntas fora do roteiro travam o atendimento', 'O bot não vende, só encaminha'],
    passos: [['Chatbot de menu', 'Bom para triagem simples, ruim para venda e dúvidas variadas.'], ['IA conversacional', 'Entende linguagem natural e áudio, consulta informações e toma ações como enviar proposta ou link de pagamento.'], ['Quando usar cada um', 'Volume alto de dúvidas variadas e venda consultiva pedem IA.']],
    p: ['talk'], faq: [['IA é mais cara que chatbot?', 'Depende do volume; compare com o custo de atendentes e de vendas perdidas.'], ['Posso migrar do meu chatbot atual?', 'Sim, a implantação aproveita perguntas e respostas que você já tem.']] },

  { slug: 'crm-com-inteligencia-artificial', nome: 'CRM com IA', t: 'CRM com inteligência artificial para PMEs | Grupo Avantte',
    h1: 'CRM com inteligência artificial que se preenche sozinho',
    sub: 'Em vez de o vendedor alimentar o CRM, a IA registra cada conversa, etapa e próximo passo.',
    dores: ['CRM vazio porque ninguém atualiza', 'Negócios parados sem dono', 'Previsão de vendas no chute'],
    passos: [['Registro automático', 'Cada contato do WhatsApp, site ou e-mail entra como negócio.'], ['Próximo passo sugerido', 'A IA faz o follow-up e avisa o vendedor quando é a vez dele.'], ['Funil confiável', 'Etapas e valores atualizados para prever o mês.']],
    p: ['talk', 'manager'], faq: [['Posso importar meus contatos?', 'Sim.'], ['Substitui o Pipedrive ou o RD?', 'Para a maioria das PMEs, sim; avaliamos o seu caso no diagnóstico.']] },

  { slug: 'erp-com-inteligencia-artificial', nome: 'ERP com IA', t: 'ERP com agentes de inteligência artificial | AVA Manager',
    h1: 'ERP com agentes de IA em todos os departamentos',
    sub: 'O AVA Manager é a IA trabalhando 24 horas para fazer o seu negócio crescer.',
    dores: ['ERP que só registra e não ajuda a decidir', 'Relatórios que ninguém tem tempo de analisar', 'Problemas descobertos tarde demais'],
    passos: [['Um agente por departamento', 'Financeiro, comercial, estoque, compras, RH e mais, cada um com um agente que acompanha os números.'], ['Alertas antes do problema', 'Conta vencendo, estoque acabando, proposta parada.'], ['Contrate o que usa', 'Ative só os departamentos que fazem sentido para a sua empresa.']],
    p: ['manager'], faq: [['Emite nota fiscal?', 'Fale com a nossa equipe sobre os módulos disponíveis para o seu caso.'], ['Posso migrar do meu ERP?', 'Sim, a consultoria planeja a migração.']] },

  { slug: 'ponto-por-reconhecimento-facial', nome: 'Ponto por reconhecimento facial', t: 'Ponto por reconhecimento facial com IA | AVA Ponto',
    h1: 'Registro de ponto por reconhecimento facial com IA',
    sub: 'O AVA Ponto reconhece o funcionário no totem, registra a marcação e entrega o espelho do mês pronto.',
    dores: ['Ponto batido pelo colega', 'Conferência manual no fechamento', 'Horas extras sem controle'],
    passos: [['Reconhecimento facial', 'Sem crachá, senha ou digital: o funcionário olha para o totem.'], ['Comprovante a cada marcação', 'Transparência para empresa e funcionário.'], ['Alertas no WhatsApp do gestor', 'Atrasos e faltas avisados na hora.']],
    p: ['ponto'], faq: [['Funciona com máscara ou óculos?', 'Fale com a nossa equipe sobre as condições de uso do equipamento.'], ['Integra com a folha?', 'O espelho do mês sai pronto para o fechamento.']] },

  { slug: 'ia-ou-contratar-atendente', nome: 'IA x contratar atendente', t: 'Contratar atendente ou usar IA? Compare | Grupo Avantte',
    h1: 'Contratar mais um atendente ou colocar a IA para atender?',
    sub: 'Antes de aumentar a folha, compare o que cada opção entrega.',
    dores: ['Atendente cobre só o horário comercial', 'Treinamento, férias e rotatividade', 'Picos de demanda que ninguém absorve'],
    passos: [['O que a IA faz melhor', 'Responder rápido, 24 horas, sem fila, com a mesma qualidade.'], ['O que a equipe faz melhor', 'Negociar casos complexos, relacionamento e decisões.'], ['A combinação', 'IA no volume e pessoas no que precisa de julgamento.']],
    p: ['talk', 'consultoria'], faq: [['A IA erra?', 'Pode errar como qualquer atendente; por isso ela segue regras e transfere quando não tem certeza.'], ['Quanto custa?', 'Os planos do AVA Talk estão em avaconnect.com.br.']] },

  { slug: 'consultoria-para-implantar-ia', nome: 'Consultoria para implantar IA', t: 'Consultoria para implantar IA na empresa | Grupo Avantte',
    h1: 'Consultoria para implantar inteligência artificial na operação',
    sub: 'Ferramenta sem processo vira custo. Implantamos IA onde ela gera resultado e preparamos a equipe.',
    dores: ['Ferramentas de IA testadas e abandonadas', 'Equipe resistente à mudança', 'Ninguém sabe por onde começar'],
    passos: [['Diagnóstico', 'Onde a IA dá retorno mais rápido na sua operação.'], ['Implantação', 'Desenho dos fluxos, configuração e integração com os sistemas.'], ['Treinamento e acompanhamento', 'Equipe preparada e indicadores acompanhados.']],
    p: ['consultoria'], faq: [['Só com produtos AVA?', 'Não. Implantamos também com as ferramentas que a empresa já usa.'], ['Quanto tempo leva?', 'Depende do escopo definido no diagnóstico.']] },

  { slug: 'diagnostico-empresarial', nome: 'Diagnóstico empresarial', t: 'Diagnóstico empresarial com IA | Grupo Avantte',
    h1: 'Diagnóstico empresarial com inteligência artificial',
    sub: 'Uma consultoria prévia feita pela IA, em cerca de 8 minutos: a nota da empresa, a nota de cada área e o impacto estimado por ano, de graça. O relatório completo com plano de ação de 90 dias custa R$ 297, abatidos da consultoria.',
    dores: ['Sensação de que algo está errado, sem saber o quê', 'Consultorias caras antes mesmo de entender o problema', 'Prioridades confusas'],
    passos: [['Conversa com a AVA', 'Perguntas objetivas sobre vendas, financeiro, processos, pessoas e tecnologia.'], ['Nota, riscos e oportunidades', 'Resultado imediato e gratuito, área por área.'], ['Detalhamento opcional', 'O que causa cada risco, as melhorias e o plano de ação de 90 dias.']],
    p: ['consultoria'], faq: [['Quanto tempo leva?', 'Cerca de 8 minutos para responder. A nota sai na hora, na tela e por e-mail.'], ['O relatório é personalizado?', 'Sim, feito a partir das suas respostas.']] },
];
