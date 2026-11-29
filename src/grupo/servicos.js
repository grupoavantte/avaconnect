// Produtos AVA vendidos pelo Grupo Avantte (nov/2026): tudo executado por IA,
// seja o cliente usando o software, seja a Avantte operando com a IA por ele.
// Cada solução tem página própria em /solucoes/<slug>.

export const PRODUTOS_AVA = [
  { slug: 'ava-talk', logo: 'talk', frente: 'vender', foto: 'home-ava', externo: 'https://avaconnect.com.br/talk', venda: 'Software com implantação',
    nome: 'AVA Talk', selo: 'Responde em segundos, 24 horas por dia', botao: 'Quero o AVA Talk',
    cardTxt: 'Atende, qualifica e vende no WhatsApp 24 horas, já ligado ao crédito e à cobrança.',
    t: 'AVA Talk: atendente e vendedor com IA no WhatsApp 24h | Grupo Avantte',
    h1: 'AVA Talk: o atendente e vendedor da sua empresa no WhatsApp, 24 horas',
    sub: 'A AVA atende cada contato na hora, tira dúvidas, qualifica, envia proposta e link de pagamento e agenda. Ligada ao AVA Cred, ela consulta o crédito antes de vender a prazo e envia a cobrança depois.',
    dores: ['Cliente que chama à noite e só recebe resposta no dia seguinte', 'Vendedor que demora e o cliente compra do concorrente', 'As mesmas perguntas respondidas o dia inteiro', 'Nenhum registro de quem chamou e por quê'],
    passos: [['Treinada com a sua empresa', 'A AVA aprende produtos, preços, prazos e o jeito de falar da sua empresa.'], ['Atende, qualifica e vende', 'Responde na hora, faz as perguntas certas, envia proposta e link de pagamento (Pix, boleto ou cartão) e marca reuniões.'], ['Passa para você só quando precisa', 'Se o cliente insiste em falar com alguém ou o caso é grave, a conversa vai para a sua equipe com o resumo pronto.']],
    incluso: ['WhatsApp oficial no número da sua empresa', 'IA treinada com os seus produtos e regras', 'CRM com o histórico de cada contato', 'Proposta, link de pagamento e agendamento', 'Consulta de crédito pelo AVA Cred antes de vender a prazo', 'Pagamento direto na conta da sua empresa'],
    versoes: [['Software', 'Você contrata pelo site, conecta o WhatsApp e acompanha tudo pelo painel.'], ['Com implantação Avantte', 'A Avantte configura a base de conhecimento, o catálogo e os agentes, conecta o WhatsApp oficial e testa com você antes de ativar.']],
    calc: { titulo: 'Quantos clientes chegam fora do horário?', campos: [['contatos', 'Contatos por mês no WhatsApp'], ['fora', 'Quantos % chegam fora do horário comercial']], tipo: 'talk' },
    faq: [['Usa o WhatsApp oficial?', 'Sim. O AVA Talk usa a API oficial do WhatsApp Business, no número da sua empresa.'], ['A IA substitui a minha equipe?', 'Ela assume o atendimento repetitivo e a venda simples, e passa para uma pessoa quando o caso pede.'], ['Os pagamentos das vendas passam pela Avantte?', 'Não. O pagamento cai direto na conta da sua empresa.'], ['Atende também no site e por e-mail?', 'Sim, além do WhatsApp: chat do site, formulários e e-mail.']] },

  { slug: 'ava-cred', logo: 'cred', frente: 'receber', foto: 'servicos-assessoria-de-cobranca', venda: 'Software ou software com assessoria',
    nome: 'AVA Cred', selo: 'Na assessoria, você só paga um percentual sobre o que for recuperado', botao: 'Quero o AVA Cred',
    cardTxt: 'Decide a quem dar prazo e cobra quem atrasou, para clientes pessoa física e jurídica.',
    t: 'AVA Cred: crédito e cobrança com IA, pessoa física e jurídica | Grupo Avantte',
    h1: 'AVA Cred: venda a prazo com regra e receba o que é seu',
    sub: 'Análise de crédito e cobrança no mesmo lugar, para quem vende a empresas e a consumidores. A IA avalia o cliente antes da venda, sugere limite e prazo, lembra antes do vencimento e negocia no atraso, dentro das regras da sua empresa.',
    dores: ['Prazo liberado no feeling e inadimplência descoberta depois', 'Contas atrasadas que ninguém tem tempo de cobrar', 'Cobrança feita pelo dono, que desgasta a relação com o cliente', 'Acordos de parcelamento esquecidos e não acompanhados'],
    passos: [['Antes da venda', 'A IA analisa o CPF ou o CNPJ, as restrições e os protestos e o histórico de compras e pagamentos com a sua empresa, e recomenda limite, prazo e entrada.'], ['Antes do vencimento', 'Lembretes pelo WhatsApp com o Pix ou o boleto, para o cliente não esquecer de pagar.'], ['Depois do vencimento', 'Cobrança e negociação pela IA, dentro do desconto e das parcelas que você definir, com o pagamento direto na sua conta.']],
    incluso: ['Clientes pessoa física (CPF) e jurídica (CNPJ)', 'Política de crédito escrita para a sua empresa', 'Recomendação de limite, prazo e entrada por cliente', 'Motivo de cada decisão registrado, com pedido de revisão', 'Lembretes antes do vencimento pelo WhatsApp', 'Cobrança e negociação no atraso, nas suas regras', 'Relatório de recuperado, negociado e pendente'],
    versoes: [['AVA Cred', 'Você usa o software: análise de crédito, lembretes e régua de cobrança automática, com mensalidade.'], ['AVA Cred com assessoria', 'A Avantte opera a cobrança por você com a IA e acompanha cada acordo até a última parcela. Mensalidade mais um percentual só sobre o que for recuperado.']],
    calc: { titulo: 'Quanto está parado na sua carteira?', campos: [['atraso', 'Total em atraso (R$)'], ['devedores', 'Quantos clientes devem']], tipo: 'cobranca' },
    faq: [['Serve para quem vende ao consumidor final?', 'Sim. O AVA Cred analisa e cobra clientes pessoa física e jurídica: crediário, mensalidades, parcelamentos e vendas a prazo para empresas.'], ['A Avantte garante que o cliente vai pagar?', 'Não. O AVA Cred reduz o risco e organiza a cobrança; a decisão de vender a prazo é sempre da sua empresa.'], ['A cobrança constrange o meu cliente?', 'Não. Seguimos o Código de Defesa do Consumidor: sem exposição, ameaças ou contato com terceiros, e só em horários permitidos.'], ['Os pagamentos passam pela Avantte?', 'Não. O Pix ou o boleto sai pela conta da sua empresa.'], ['E se o cliente discordar de uma decisão de crédito?', 'Cada decisão fica registrada com o motivo e pode ser revista a pedido, como prevê a LGPD.'], ['Funciona com o meu sistema?', 'O AVA Cred trabalha junto com o AVA Talk e o AVA Manager. A ligação com outros sistemas é avaliada na implantação.']] },

  { slug: 'ava-manager', logo: 'manager', frente: 'gestao', foto: 'ava-connect', externo: 'https://avaconnect.com.br/manager', venda: 'Software: ERP ou Copilot',
    nome: 'AVA Manager', selo: 'Como ERP completo ou ligado ao sistema que você já usa', botao: 'Quero o AVA Manager',
    cardTxt: 'Agentes de IA em cada área da empresa, como ERP completo ou ligados ao seu sistema atual.',
    t: 'AVA Manager: ERP com IA ou Copilot para o seu sistema | Grupo Avantte',
    h1: 'AVA Manager: agentes de IA trabalhando em cada área da sua empresa',
    sub: 'Use como ERP completo ou na versão Copilot, em que os agentes trabalham ligados ao sistema que a sua empresa já usa. Eles acompanham financeiro, vendas e estoque, mostram onde a empresa perde resultado e respondem pelo WhatsApp.',
    dores: ['Sistemas que não conversam e informação espalhada em planilhas', 'Relatório que só sai quando alguém para tudo para montar', 'Dono que precisa perguntar para saber quanto vendeu', 'Erros de lançamento descobertos tarde demais'],
    passos: [['Escolha a versão', 'ERP completo para quem ainda não tem sistema ou quer trocar, ou Copilot para manter o sistema atual.'], ['Agentes por departamento', 'Financeiro, comercial, estoque, compras e outros: só os departamentos que a empresa usa, e os demais podem ser ligados depois.'], ['Consultor IA incluso', 'Analisa os números, mostra onde a empresa está perdendo resultado, monta plano de ação e responde perguntas pelo WhatsApp.']],
    incluso: ['Departamentos contratados conforme a necessidade', 'Consultor IA com plano de ação', 'Alertas e respostas pelo WhatsApp', 'Análise de crédito de clientes (AVA Cred)', 'Implantação acompanhada pela Avantte', 'Versão ERP ou Copilot'],
    versoes: [['AVA Manager ERP', 'O sistema completo dividido em departamentos, com os agentes e o consultor IA embutidos.'], ['AVA Manager Copilot', 'Os mesmos agentes ligados ao sistema que a sua empresa já usa, sem migrar dados. A ligação com cada sistema é avaliada antes da proposta.']],
    faq: [['Preciso trocar o meu sistema?', 'Não. Na versão Copilot os agentes trabalham ligados ao sistema atual; a viabilidade da ligação é avaliada antes da proposta.'], ['Como é o preço?', 'Sob proposta, conforme a versão, os departamentos e o número de usuários.'], ['Quem faz a implantação?', 'A equipe Avantte acompanha a implantação do começo ao fim.']] },

  { slug: 'ava-growth', logo: 'growth', frente: 'vender', foto: 'servicos-captacao-de-clientes', venda: 'Serviço operado por IA, por assinatura',
    nome: 'AVA Growth', selo: 'Cada real investido medido até a venda', botao: 'Quero o AVA Growth',
    cardTxt: 'Marketing operado por IA: peças, textos, redes, sites e campanhas, medidos até a venda.',
    t: 'AVA Growth: marketing com IA medido até a venda | Grupo Avantte',
    h1: 'AVA Growth: o marketing da sua empresa operado por IA',
    sub: 'Peças, textos, redes sociais, sites e campanhas no Meta e no Google criados e acompanhados pela IA da Avantte. Você aprova pelo WhatsApp, e o AVA Talk atende cada contato para medir quanto custou cada venda.',
    dores: ['Anúncio que gera clique e não gera cliente', 'Redes sociais paradas por falta de tempo', 'Agência que entrega curtidas e não sabe dizer quanto vendeu', 'Site bonito que não capta contato'],
    passos: [['Plano e criação', 'A IA monta o calendário, as peças, os textos e as campanhas a partir do seu setor e dos seus produtos.'], ['Você aprova pelo WhatsApp', 'Nada vai ao ar sem o seu ok: a peça chega no WhatsApp e você aprova ou pede ajuste.'], ['Medido até a venda', 'Cada contato é atendido pelo AVA Talk e registrado com a origem, para você saber quanto custou cada cliente.']],
    incluso: ['Calendário de conteúdo e peças para as redes', 'Textos de posts, anúncios e páginas', 'Campanhas no Meta e no Google', 'Sites e páginas de captação', 'Monitoramento das redes sociais', 'Relatório de custo por contato e por venda'],
    versoes: [['Presença', 'Calendário, peças, textos e monitoramento das redes sociais.'], ['Captação', 'Presença mais campanhas no Meta e no Google e páginas de captação.'], ['Vendas', 'Captação mais o AVA Talk atendendo cada contato e o relatório de custo por venda.']],
    calc: { titulo: 'Quanto custa cada cliente novo hoje?', campos: [['verba', 'Investimento em anúncios por mês (R$)'], ['clientes', 'Clientes novos por mês vindos de anúncios']], tipo: 'captacao' },
    faq: [['Vocês garantem um número de clientes?', 'Não prometemos números. Garantimos o processo completo e a medição de cada etapa, para decidir com dados.'], ['A conta de anúncios fica com quem?', 'Com a sua empresa. A verba é paga direto por você e a conta e o histórico continuam seus.'], ['Quem cria as peças?', 'A IA da Avantte cria; você aprova cada peça antes de ir ao ar.']] },

  { slug: 'ava-ponto', logo: 'ponto', frente: 'gestao', foto: 'servicos-recrutamento-e-selecao', externo: 'https://avaconnect.com.br/ponto', venda: 'Software',
    nome: 'AVA Ponto', selo: 'Ponto por reconhecimento facial, sem digitar nada', botao: 'Quero o AVA Ponto',
    cardTxt: 'Ponto por reconhecimento facial no totem, com o espelho do mês fechado pela IA.',
    t: 'AVA Ponto: ponto por reconhecimento facial com IA | Grupo Avantte',
    h1: 'AVA Ponto: o ponto da equipe registrado pelo rosto, sem papel',
    sub: 'O funcionário toca na tela do totem AVA Ponto, olha para a câmera e o ponto é registrado por reconhecimento facial. A IA fecha o espelho do mês e avisa o gestor no WhatsApp sobre atrasos, faltas e horas extras.',
    dores: ['Folha de ponto em papel ou em planilha', 'Horas extras descobertas só no fechamento', 'Ponto batido por um colega', 'Horas perdidas conferindo a jornada todo mês'],
    passos: [['Registro pelo rosto', 'No totem, sem digitar nada. Equipe externa pode marcar pelo próprio celular, com registro do local.'], ['Espelho fechado pela IA', 'Horas extras e banco de horas calculados para o fechamento do mês.'], ['Avisos no WhatsApp', 'O gestor recebe atrasos, faltas e horas extras no próprio WhatsApp.']],
    incluso: ['Totem entregue pronto e instalado pela Avantte', 'Reconhecimento facial com consentimento (LGPD)', 'Marcação pelo celular para equipe externa', 'Espelho do mês, horas extras e banco de horas', 'Avisos ao gestor pelo WhatsApp', 'Integração com o AVA Manager'],
    faq: [['Preciso comprar relógio de ponto?', 'Não. O totem AVA Ponto é entregue pronto e instalado pela equipe Avantte.'], ['E a Portaria 671?', 'O AVA Ponto está em adequação à Portaria 671 (REP-P); a proposta informa a situação e a data de liberação.'], ['Como é o preço?', 'Sob proposta, pelo número de funcionários.']] },
];

// As três frentes que organizam os produtos na página inicial e no índice.
export const FRENTES = [
  { id: 'vender', nome: 'Vender mais', txt: 'Mais clientes chegando e cada contato atendido na hora.', foto: 'servicos-captacao-de-clientes', itens: [['AVA Growth · marketing com IA', '/solucoes/ava-growth'], ['AVA Talk · atendimento e vendas', '/solucoes/ava-talk']] },
  { id: 'receber', nome: 'Receber melhor', txt: 'Prazo só para quem paga e o atrasado de volta ao caixa.', foto: 'servicos-assessoria-de-cobranca', selo: 'Na assessoria, você só paga sobre o que recuperar', itens: [['AVA Cred · crédito e cobrança', '/solucoes/ava-cred']] },
  { id: 'gestao', nome: 'Gestão e equipe', txt: 'Os números da empresa e a jornada da equipe sob controle.', foto: 'servicos-recrutamento-e-selecao', itens: [['AVA Manager · ERP ou Copilot', '/solucoes/ava-manager'], ['AVA Ponto · ponto por reconhecimento facial', '/solucoes/ava-ponto']] },
];

// Endereços antigos de serviços que agora são produtos.
export const REDIRECIONA = [
  ['/servicos', '/solucoes'], ['/servicos/assessoria-de-cobranca', '/solucoes/ava-cred'], ['/servicos/analise-de-credito', '/solucoes/ava-cred'],
  ['/servicos/captacao-de-clientes', '/solucoes/ava-growth'], ['/servicos/recrutamento-e-selecao', '/solucoes'],
];
