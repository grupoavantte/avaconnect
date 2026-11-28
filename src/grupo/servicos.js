// Serviços executados pela Avantte (consultoria e assessoria com tecnologia por trás), não produtos de software.

export const SERVICOS = [
  { slug: 'assessoria-de-cobranca', frente: 'receber', selo: 'Você só paga sobre o que recuperar', botao: 'Quero recuperar meu dinheiro', cardTxt: 'Recuperamos o dinheiro atrasado sem desgastar o seu cliente.',
    incluso: ['Organização e conferência da carteira em atraso', 'Contato com cada devedor pelo WhatsApp e por e-mail', 'Negociação dentro das regras que você define', 'Pix ou boleto pela conta da sua empresa', 'Acompanhamento de cada acordo até a última parcela', 'Relatório de recuperado, negociado e pendente'],
    calc: { titulo: 'Quanto está parado na sua carteira?', campos: [['atraso', 'Total em atraso (R$)'], ['devedores', 'Quantos clientes devem']], tipo: 'cobranca' }, nome: 'Assessoria de cobrança', t: 'Assessoria de cobrança para PMEs: recupere o atrasado | Grupo Avantte',
    h1: 'Assessoria de cobrança: o dinheiro atrasado de volta, sem desgastar o cliente',
    sub: 'A Avantte assume a cobrança da sua carteira: contato com cada devedor, negociação dentro das suas regras e pagamento direto na sua conta. Você paga sobre o que for recuperado.',
    dores: ['Contas atrasadas que ninguém tem tempo de cobrar', 'Cobrança feita pelo dono, que desgasta a relação com o cliente', 'Acordos de parcelamento esquecidos e não acompanhados', 'Nenhuma visão de quanto está para receber e de quem'],
    passos: [['Carteira organizada', 'Recebemos a lista de títulos em atraso, conferimos e separamos por valor e idade da dívida.'], ['Negociação nas suas regras', 'Você define desconto máximo, parcelas e prazos. Cada devedor é contatado pelo WhatsApp e por e-mail, em horário comercial e com tom respeitoso.'], ['Pagamento na sua conta', 'O Pix ou boleto sai pela sua conta ou gateway; nenhum valor passa pela Avantte.'], ['Acompanhamento até o fim', 'Acordos acompanhados parcela a parcela, com relatório de recuperado, negociado e pendente.']],
    p: ['consultoria'],
    faq: [['Como a Avantte cobra por esse serviço?', 'Um percentual sobre o valor efetivamente recebido, definido conforme a idade e o volume da carteira. Se nada for recuperado, não há percentual.'], ['A cobrança constrange o meu cliente?', 'Não. Seguimos o Código de Defesa do Consumidor: sem exposição, ameaças ou contato com terceiros, e em horários permitidos.'], ['O dinheiro passa pela Avantte?', 'Não. O devedor paga direto na conta ou no gateway da sua empresa.'], ['Funciona para dívidas antigas?', 'Sim, com expectativa de recuperação menor; avaliamos a carteira antes de começar.']] },

  { slug: 'analise-de-credito', frente: 'receber', selo: 'Venda a prazo com regra, não com feeling', botao: 'Quero analisar meus clientes', cardTxt: 'Decidimos a quem dar prazo antes da inadimplência acontecer.',
    incluso: ['Política de crédito escrita para a sua empresa', 'Análise do CNPJ, sócios, protestos e pendências', 'Histórico de compra e pagamento de cada cliente', 'Recomendação de limite, prazo e entrada', 'Registro do motivo de cada decisão', 'Revisão periódica dos limites'],
    calc: { titulo: 'Quanto a inadimplência custa na sua margem?', campos: [['vendas', 'Vendas a prazo no último ano (R$)'], ['inadimplencia', 'Inadimplência no último ano (R$)'], ['margem', 'Sua margem de lucro (%)']], tipo: 'credito' }, nome: 'Análise de crédito', t: 'Análise de crédito para vender a prazo com segurança | Grupo Avantte',
    h1: 'Análise de crédito para vender a prazo sem medo da inadimplência',
    sub: 'Antes de liberar prazo para um cliente empresa, a Avantte analisa o CNPJ, os sócios, os protestos e o histórico de compras e recomenda limite e condição, seguindo a política de crédito da sua empresa.',
    dores: ['Prazo liberado no feeling e inadimplência descoberta depois', 'Vendedor aprova crédito para bater meta', 'Nenhuma política de crédito escrita', 'Cliente bom e cliente arriscado recebendo as mesmas condições'],
    passos: [['Política de crédito', 'Escrevemos com você as regras: quem compra a prazo, com qual limite, em quantos dias e quando pedir entrada.'], ['Análise de cada cliente', 'Situação do CNPJ na Receita, tempo de empresa, sócios, protestos, pendências e processos, somados ao histórico de compra e pagamento com a sua empresa.'], ['Recomendação clara', 'Aprovado com limite e prazo, aprovado com entrada, só à vista ou análise mais profunda, sempre com o motivo.'], ['Revisão periódica', 'Limites revistos conforme o cliente compra e paga.']],
    p: ['consultoria'],
    faq: [['Vocês analisam pessoa física?', 'O serviço é voltado a vendas entre empresas (CNPJ). Para pessoa física, fale com a nossa equipe.'], ['A Avantte garante que o cliente vai pagar?', 'Não. A análise reduz o risco e a decisão final é sempre da sua empresa. Garantia de pagamento é seguro de crédito, outro tipo de contrato.'], ['Quanto tempo leva uma análise?', 'Depende das informações disponíveis; a política de crédito define quais casos têm resposta rápida e quais pedem análise mais profunda.'], ['Como os dados são tratados?', 'Conforme a LGPD, apenas para proteção ao crédito, com guarda segura e registro de cada decisão.']] },

  { slug: 'recrutamento-e-selecao', frente: 'equipe', selo: 'Lista curta pronta para a sua entrevista', botao: 'Quero abrir uma vaga', cardTxt: 'Encontramos os candidatos certos sem parar a sua operação.',
    incluso: ['Perfil da vaga definido com você', 'Anúncio e divulgação da vaga', 'Triagem de cada candidato pelo WhatsApp', 'Lista curta com resumo de cada candidato', 'Entrevista final agendada na sua agenda', 'Integração do contratado e ligação com o AVA Ponto'],
    calc: { titulo: 'Quanto custa a rotatividade da sua equipe?', campos: [['saidas', 'Pessoas que saíram em até 90 dias no último ano'], ['custo', 'Custo de cada troca (R$): rescisão, treino, tempo perdido']], tipo: 'rh' }, nome: 'Recrutamento e seleção', t: 'Recrutamento e seleção para PMEs pelo WhatsApp | Grupo Avantte',
    h1: 'Recrutamento e seleção: os candidatos certos sem parar a operação',
    sub: 'A Avantte divulga a vaga, conversa com os candidatos pelo WhatsApp, faz a triagem e entrega uma lista curta pronta para a sua entrevista final.',
    dores: ['Vaga aberta há semanas e a equipe sobrecarregada', 'Centenas de currículos que ninguém consegue ler', 'Contratação errada que sai em 30 dias', 'Funcionário novo sem integração'],
    passos: [['Perfil da vaga', 'Definimos com você o que a função exige de verdade: experiência, horário, local e remuneração.'], ['Divulgação e triagem', 'Anunciamos a vaga e conversamos com cada candidato pelo WhatsApp, por texto ou áudio, com as mesmas perguntas para todos.'], ['Lista curta', 'Você recebe os melhores candidatos, com um resumo de cada um, e a entrevista já agendada.'], ['Integração', 'O contratado recebe regras, horários e documentos pelo WhatsApp e, se a empresa usa o AVA Ponto, já entra no controle de jornada.']],
    p: ['consultoria'],
    faq: [['Quem decide a contratação?', 'Sempre a sua empresa. Entregamos a triagem e a recomendação.'], ['Como evitam discriminação na seleção?', 'A triagem usa só critérios da vaga. Idade, gênero, raça, estado civil, religião e gravidez não entram nas perguntas nem na avaliação.'], ['Atendem vagas operacionais e administrativas?', 'Sim. O serviço rende mais em vagas com muitos candidatos, como atendimento, vendas, produção e logística.'], ['O candidato sabe que conversa com a Avantte?', 'Sim. Ele é informado de quem conduz a seleção e de como seus dados serão usados, conforme a LGPD.']] },

  { slug: 'captacao-de-clientes', frente: 'vender', selo: 'Cada real investido medido até a venda', botao: 'Quero mais clientes', cardTxt: 'Trazemos clientes novos e medimos quanto custou cada um.',
    incluso: ['Site ou páginas de captação por serviço e região', 'Medição instalada (pixel e origem de cada contato)', 'Criativos e campanhas no Meta e no Google', 'Atendimento de cada contato em menos de 1 minuto', 'CRM com a origem e a etapa de cada contato', 'Relatório semanal no seu WhatsApp'],
    calc: { titulo: 'Quanto custa cada cliente novo hoje?', campos: [['verba', 'Investimento em anúncios por mês (R$)'], ['clientes', 'Clientes novos por mês vindos de anúncios']], tipo: 'captacao' }, nome: 'Captação de clientes', t: 'Captação de clientes: do anúncio à venda medida | Grupo Avantte',
    h1: 'Captação de clientes: do anúncio até a venda, com cada real medido',
    sub: 'A Avantte monta o site ou as páginas de captação, cria e gerencia os anúncios e garante que cada contato seja atendido na hora, com relatório de quanto custou cada cliente novo.',
    dores: ['Anúncio que gera clique e não gera cliente', 'Lead que chega à noite e só é respondido no dia seguinte', 'Agência que entrega curtidas e não sabe dizer quanto vendeu', 'Site bonito que não capta contato'],
    passos: [['Páginas que captam', 'Site ou páginas por serviço e região, com formulário, WhatsApp e medição instalados.'], ['Anúncios no Meta e no Google', 'Criativos, públicos e campanhas gerenciados pela Avantte; a verba é paga pela sua empresa, na sua própria conta.'], ['Atendimento em menos de 1 minuto', 'Cada contato é respondido na hora, qualificado e registrado no CRM com a origem.'], ['Relatório semanal', 'Investimento, contatos, conversas, vendas e custo por cliente novo, enviado no seu WhatsApp.']],
    p: ['consultoria'],
    faq: [['Vocês garantem um número de clientes?', 'Não prometemos números. Garantimos o processo completo e a medição de cada etapa, para decidir com dados.'], ['A conta de anúncios fica com quem?', 'Com a sua empresa. A Avantte opera com acesso de parceiro, e a conta e o histórico continuam seus.'], ['Quanto preciso investir em anúncios?', 'Definimos juntos a verba inicial conforme o setor e a região, e ajustamos pelos resultados medidos.'], ['Atendem setores com regras de publicidade, como saúde e advocacia?', 'Sim, revisando cada anúncio conforme as regras do conselho profissional do setor.']] },
];

// As três frentes que organizam os serviços na página inicial e no índice.
export const FRENTES = [
  { id: 'vender', nome: 'Vender mais', txt: 'Mais clientes chegando e cada contato atendido na hora.', foto: 'servicos-captacao-de-clientes', itens: [['Captação de clientes', '/servicos/captacao-de-clientes'], ['Atendimento e vendas com IA (AVA Talk)', 'https://avaconnect.com.br/talk']] },
  { id: 'receber', nome: 'Receber melhor', txt: 'Prazo só para quem paga e o atrasado de volta ao caixa.', foto: 'servicos-assessoria-de-cobranca', selo: 'Cobrança: você só paga sobre o que recuperar', itens: [['Análise de crédito', '/servicos/analise-de-credito'], ['Assessoria de cobrança', '/servicos/assessoria-de-cobranca']] },
  { id: 'equipe', nome: 'Equipe certa', txt: 'As pessoas certas contratadas e a jornada sob controle.', foto: 'servicos-recrutamento-e-selecao', itens: [['Recrutamento e seleção', '/servicos/recrutamento-e-selecao'], ['Ponto por reconhecimento facial (AVA Ponto)', 'https://avaconnect.com.br/ponto']] },
];

// Ícones dos serviços: mesma linguagem do logo Avantte (quadrado navy, traço branco, ponto verde-água).
const ICONE_BASE = '<rect width="100" height="100" rx="24" fill="#0E1B2E"/>';
const ICONE_DESENHO = {
  'assessoria-de-cobranca': '<path d="M71 62A24 24 0 1 1 71 38" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M59 35L71 38L73 26" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="50" r="8" fill="#12D8C4"/>',
  'analise-de-credito': '<path d="M24 66A26 26 0 0 1 76 66" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M50 66L64 44" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="50" cy="66" r="8" fill="#12D8C4"/>',
  'recrutamento-e-selecao': '<path d="M28 76Q28 54 50 54Q72 54 72 76" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="50" cy="36" r="11" fill="#12D8C4"/>',
  'captacao-de-clientes': '<path d="M24 70L42 52L54 62L70 44" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="76" cy="36" r="8" fill="#12D8C4"/>',
};
export function iconeServico(slug, tamanho = 48, cls = 'sv-ico') {
  const d = ICONE_DESENHO[slug];
  if (!d) return '';
  return `<svg class="${cls}" width="${tamanho}" height="${tamanho}" viewBox="0 0 100 100" aria-hidden="true">${ICONE_BASE}${d}</svg>`;
}
