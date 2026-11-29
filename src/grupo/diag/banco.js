// Diagnóstico empresarial do Grupo Avantte (versão 2, nov/2026): perguntas adaptativas, notas e estimativas de impacto.
// Cada opção tem `s` (pontos de 0 a 3, ou null quando não pontua) e, quando entra nas contas, `v` (valor numérico).
// `se` mostra a pergunta só quando a condição vale: { p: id, maior: n } compara o `v` da resposta.

export const CONTEXTO = [
  { id: 'segmento', area: 'empresa', texto: 'Qual é o segmento da empresa?', opcoes: ['Indústria', 'Comércio e varejo', 'Distribuição e atacado', 'Serviços', 'Saúde', 'E-commerce', 'Agro', 'Outro'].map((t) => ({ t })) },
  { id: 'faturamento', area: 'empresa', texto: 'Qual é o faturamento médio por mês?', opcoes: [
    { t: 'Até R$ 50 mil', v: 30000 }, { t: 'De R$ 50 mil a R$ 200 mil', v: 120000 }, { t: 'De R$ 200 mil a R$ 1 milhão', v: 450000 }, { t: 'Acima de R$ 1 milhão', v: 1500000 }] },
  { id: 'ticket', area: 'empresa', texto: 'Qual é o valor médio de cada venda?', opcoes: [
    { t: 'Até R$ 500', v: 250 }, { t: 'De R$ 500 a R$ 2 mil', v: 1000 }, { t: 'De R$ 2 mil a R$ 10 mil', v: 4500 }, { t: 'Acima de R$ 10 mil', v: 20000 }] },
  { id: 'equipe', area: 'empresa', texto: 'Quantas pessoas trabalham na empresa?', opcoes: ['Até 5', 'De 6 a 20', 'De 21 a 50', 'Mais de 50'].map((t) => ({ t })) },
];

export const AREAS = [
  { id: 'financeiro', nome: 'Gestão financeira', perguntas: [
    { id: 'f1', texto: 'Como a empresa controla as contas a pagar e a receber?', opcoes: [
      { t: 'De cabeça ou no caderno', s: 0, c: 'Esse é um dos pontos que mais travam o crescimento. Anotei como prioridade.' },
      { t: 'Planilha, nem sempre atualizada', s: 1 }, { t: 'Planilha ou sistema atualizado toda semana', s: 2 },
      { t: 'Sistema atualizado todo dia e conciliado com o banco', s: 3 }] },
    { id: 'f2', texto: 'Você consegue prever o saldo do caixa dos próximos 60 dias?', opcoes: [
      { t: 'Não, descubro quando falta', s: 0, c: 'Sem previsão, a empresa decide sempre no aperto. Isso tem solução simples.' },
      { t: 'Tenho uma ideia aproximada', s: 1 }, { t: 'Sim, para o mês atual', s: 2 }, { t: 'Sim, com fluxo de caixa projetado', s: 3 }] },
    { id: 'f3', texto: 'As contas da empresa e as suas pessoais são separadas?', opcoes: [
      { t: 'Ficam misturadas', s: 0 }, { t: 'Separadas, mas uso a empresa para gastos pessoais', s: 1 },
      { t: 'Separadas, com retirada variável', s: 2 }, { t: 'Separadas, com pró-labore fixo', s: 3 }] },
  ] },
  { id: 'margem', nome: 'Preço e margem', perguntas: [
    { id: 'm1', texto: 'Como a empresa define o preço de venda?', opcoes: [
      { t: 'Pelo preço do concorrente', s: 0, c: 'Copiar o preço do concorrente é copiar também os custos dele, que não são os seus.' },
      { t: 'Custo do produto mais um percentual', s: 1 }, { t: 'Custo completo, com impostos e despesas', s: 2 },
      { t: 'Custo completo e margem-alvo revisada com frequência', s: 3 }] },
    { id: 'm2', texto: 'De cada R$ 100 vendidos, quanto sobra de lucro líquido?', opcoes: [
      { t: 'Não sei', s: 0, v: null, c: 'Muito comum. Saber esse número costuma mudar a forma de vender.' },
      { t: 'Menos de R$ 5', s: 1, v: 0.03 }, { t: 'De R$ 5 a R$ 10', s: 2, v: 0.075 }, { t: 'Mais de R$ 10', s: 3, v: 0.12 }] },
    { id: 'm3', texto: 'Você sabe quais produtos ou serviços dão mais lucro?', opcoes: [
      { t: 'Não', s: 0 }, { t: 'Tenho uma ideia', s: 1 }, { t: 'Sei dos principais', s: 2 }, { t: 'Sei de todos e acompanho todo mês', s: 3 }] },
  ] },
  { id: 'credito', nome: 'Crédito e cobrança', perguntas: [
    { id: 'c1', texto: 'Quanto das vendas é feito a prazo (boleto, crediário, faturado)?', opcoes: [
      { t: 'Nada, só à vista', s: null, v: 0, c: 'Ótimo para o caixa. Vou pular as perguntas de cobrança.' },
      { t: 'Até 25%', s: null, v: 0.15 }, { t: 'De 25% a 50%', s: null, v: 0.375 }, { t: 'Mais da metade', s: null, v: 0.7 }] },
    { id: 'c2', se: { p: 'c1', maior: 0 }, texto: 'Do que é vendido a prazo, quanto atrasa ou não é pago?', opcoes: [
      { t: 'Menos de 2%', s: 3, v: 0.01 }, { t: 'De 2% a 5%', s: 2, v: 0.035 },
      { t: 'De 5% a 10%', s: 1, v: 0.075, c: 'Esse nível de atraso já pesa no caixa. Vou calcular o impacto.' },
      { t: 'Mais de 10%', s: 0, v: 0.13, c: 'Aqui tem muito a recuperar. Vou calcular o impacto.' }, { t: 'Não sei', s: 0, v: 0.06 }] },
    { id: 'c3', se: { p: 'c1', maior: 0 }, texto: 'Como a empresa decide se pode vender a prazo para um cliente?', opcoes: [
      { t: 'Confio no cliente', s: 0 }, { t: 'Consulto o CPF ou o CNPJ às vezes', s: 1 },
      { t: 'Consulto sempre antes de vender', s: 2 }, { t: 'Tenho política de crédito com limite por cliente', s: 3 }] },
    { id: 'c4', se: { p: 'c1', maior: 0 }, texto: 'E quando o cliente atrasa?', opcoes: [
      { t: 'Cobro quando lembro', s: 0 }, { t: 'O dono cobra pessoalmente', s: 1, c: 'Cobrança feita pelo dono desgasta a relação e toma tempo de quem deveria estar vendendo.' },
      { t: 'Alguém cobra com rotina', s: 2 }, { t: 'Lembrete antes do vencimento e régua de cobrança', s: 3 }] },
  ] },
  { id: 'vendas', nome: 'Vendas', perguntas: [
    { id: 'v1', texto: 'O que acontece com um orçamento depois que é enviado?', opcoes: [
      { t: 'Esperamos o cliente responder', s: 0, c: 'Boa parte das vendas se perde por falta de retorno, não por preço.' },
      { t: 'Cobramos quando alguém lembra', s: 1 }, { t: 'Lista com retorno cobrado', s: 2 }, { t: 'CRM com etapas, responsável e data de retorno', s: 3 }] },
    { id: 'v2', texto: 'De cada 10 orçamentos, quantos viram venda?', opcoes: [
      { t: 'Não sei', s: 0, v: 0.2 }, { t: '1 ou 2', s: 1, v: 0.15 }, { t: 'De 3 a 5', s: 2, v: 0.4 }, { t: 'Mais de 5', s: 3, v: 0.6 }] },
    { id: 'v3', texto: 'Quanto das vendas depende de você, dono?', opcoes: [
      { t: 'Quase todas', s: 0, c: 'Quando as vendas dependem do dono, a empresa cresce só até onde a agenda dele aguenta.' },
      { t: 'Mais da metade', s: 1 }, { t: 'Só as maiores', s: 2 }, { t: 'Quase nenhuma, a equipe vende', s: 3 }] },
  ] },
  { id: 'marketing', nome: 'Marketing', perguntas: [
    { id: 'k1', texto: 'De onde vêm os clientes novos?', opcoes: [
      { t: 'Só de indicação', s: 0 }, { t: 'Redes sociais, sem frequência', s: 1 },
      { t: 'Redes e anúncios com frequência', s: 2 }, { t: 'Plano com metas e custo por cliente medido', s: 3 }] },
    { id: 'k2', texto: 'Quanto a empresa investe em anúncios por mês?', opcoes: [
      { t: 'Nada', s: null, v: 0 }, { t: 'Até R$ 1 mil', s: null, v: 500 }, { t: 'De R$ 1 mil a R$ 5 mil', s: null, v: 3000 }, { t: 'Mais de R$ 5 mil', s: null, v: 8000 }] },
    { id: 'k3', se: { p: 'k2', maior: 0 }, texto: 'Você sabe quanto custa conquistar cada cliente novo?', opcoes: [
      { t: 'Não', s: 0, c: 'Sem esse número, não dá para saber qual anúncio paga a conta.' }, { t: 'Tenho uma ideia', s: 1 },
      { t: 'Sei por canal', s: 2 }, { t: 'Sei e uso para decidir onde investir', s: 3 }] },
  ] },
  { id: 'atendimento', nome: 'Atendimento', perguntas: [
    { id: 'a1', texto: 'Quantos contatos de clientes e interessados chegam por mês (WhatsApp, telefone, site)?', opcoes: [
      { t: 'Até 50', s: null, v: 30 }, { t: 'De 50 a 200', s: null, v: 120 }, { t: 'De 200 a 1.000', s: null, v: 500 }, { t: 'Mais de 1.000', s: null, v: 1500 }] },
    { id: 'a2', texto: 'Quanto tempo um interessado espera pela primeira resposta?', opcoes: [
      { t: 'Horas ou até dias', s: 0, v: 0.3, c: 'Quem espera horas costuma fechar com quem respondeu primeiro. Vou calcular o impacto.' },
      { t: 'Até 1 hora', s: 1, v: 0.15 }, { t: 'Poucos minutos', s: 2, v: 0.05 }, { t: 'Na hora, inclusive fora do horário', s: 3, v: 0 }] },
    { id: 'a3', texto: 'O que acontece com quem chama à noite ou no fim de semana?', opcoes: [
      { t: 'Só é atendido no próximo dia útil', s: 0 }, { t: 'Respondo do meu celular quando vejo', s: 1, c: 'Atender de madrugada pelo celular cansa e não escala.' },
      { t: 'Recebe uma mensagem automática', s: 2 }, { t: 'É atendido e pode comprar na hora', s: 3 }] },
  ] },
  { id: 'processos', nome: 'Processos', perguntas: [
    { id: 'p1', texto: 'As tarefas principais da empresa estão padronizadas?', opcoes: [
      { t: 'Cada um faz de um jeito', s: 0 }, { t: 'Algumas, mas só na cabeça das pessoas', s: 1 },
      { t: 'Os principais processos estão escritos', s: 2 }, { t: 'Escritos, treinados e revisados', s: 3 }] },
    { id: 'p2', texto: 'Com que frequência acontecem erros e retrabalho (pedido errado, entrega atrasada, nota refeita)?', opcoes: [
      { t: 'Toda semana', s: 0, c: 'Retrabalho frequente é custo escondido: horas pagas para fazer duas vezes.' },
      { t: 'Algumas vezes por mês', s: 1 }, { t: 'Raramente', s: 2 }, { t: 'Quase nunca, e medimos', s: 3 }] },
    { id: 'p3', texto: 'Se uma pessoa-chave sair amanhã, a empresa continua funcionando?', opcoes: [
      { t: 'Para', s: 0 }, { t: 'Sofre muito', s: 1 }, { t: 'Sofre um pouco', s: 2 }, { t: 'Continua, está tudo documentado', s: 3 }] },
  ] },
  { id: 'pessoas', nome: 'Pessoas e liderança', perguntas: [
    { id: 'e1', texto: 'Como você acompanha o desempenho da equipe?', opcoes: [
      { t: 'Não acompanho', s: 0 }, { t: 'Conversas informais', s: 1 }, { t: 'Metas para alguns cargos', s: 2 }, { t: 'Metas, indicadores e reuniões para todos', s: 3 }] },
    { id: 'e2', texto: 'Cada pessoa sabe exatamente o que se espera dela?', opcoes: [
      { t: 'Não', s: 0 }, { t: 'Mais ou menos', s: 1 }, { t: 'Sim, combinado de boca', s: 2 }, { t: 'Sim, com funções e metas escritas', s: 3 }] },
    { id: 'e3', texto: 'Como está a rotatividade da equipe?', opcoes: [
      { t: 'Alta, sempre contratando', s: 0 }, { t: 'Média', s: 1 }, { t: 'Baixa', s: 2 }, { t: 'Baixa, e as pessoas crescem aqui', s: 3 }] },
  ] },
  { id: 'tecnologia', nome: 'Tecnologia', perguntas: [
    { id: 't1', texto: 'Como estão os sistemas da empresa?', opcoes: [
      { t: 'Quase tudo no papel e no WhatsApp', s: 0 }, { t: 'Planilhas soltas', s: 1 },
      { t: 'Tem sistema de gestão, mas mal aproveitado', s: 2 }, { t: 'Sistema integrado e bem usado, com automações', s: 3 }] },
    { id: 't2', texto: 'A mesma informação é digitada em lugares diferentes?', opcoes: [
      { t: 'O tempo todo', s: 0 }, { t: 'Com frequência', s: 1 }, { t: 'Às vezes', s: 2 }, { t: 'Quase nunca, os sistemas conversam', s: 3 }] },
  ] },
  { id: 'gestao', nome: 'Estratégia e indicadores', perguntas: [
    { id: 'g1', texto: 'Como são tomadas as decisões importantes?', opcoes: [
      { t: 'Pela intuição', s: 0 }, { t: 'Olhando o saldo do banco', s: 1 }, { t: 'Com alguns relatórios mensais', s: 2 }, { t: 'Com indicadores acompanhados toda semana', s: 3 }] },
    { id: 'g2', texto: 'A empresa tem metas para o ano?', opcoes: [
      { t: 'Não', s: 0 }, { t: 'Só de faturamento, na cabeça', s: 1 }, { t: 'Metas escritas de faturamento e lucro', s: 2 }, { t: 'Plano anual com metas por área, acompanhado', s: 3 }] },
    { id: 'g3', texto: 'Se você ficar 30 dias fora, o que acontece com a empresa?', opcoes: [
      { t: 'Para', s: 0, c: 'Esse é o ponto central: a empresa precisa funcionar sem depender de você em tudo.' },
      { t: 'Funciona mal', s: 1 }, { t: 'Funciona, com algumas decisões esperando', s: 2 }, { t: 'Funciona normalmente', s: 3 }] },
  ] },
];

/** Lista plana das perguntas, na ordem do questionário. */
export const PERGUNTAS = [...CONTEXTO, ...AREAS.flatMap((a) => a.perguntas.map((p) => ({ ...p, area: a.id })))];

/** Mostra a pergunta? (mesma regra no servidor e na tela) */
export function visivel(p, r, todas) {
  if (!p.se) return true;
  const alvo = todas.find((x) => x.id === p.se.p);
  const resp = alvo && r[p.se.p] != null ? alvo.opcoes[r[p.se.p]] : null;
  return !!resp && Number(resp.v) > p.se.maior;
}

/** Notas de 0 a 100 por área (só perguntas que pontuam e estão visíveis); área sem pergunta aplicável fica fora da média. */
export function notas(r) {
  const out = {};
  for (const a of AREAS) {
    const pts = a.perguntas.filter((p) => visivel(p, r, PERGUNTAS)).map((p) => p.opcoes[r[p.id]]?.s).filter((s) => s != null);
    out[a.id] = pts.length ? Math.round((pts.reduce((x, y) => x + y, 0) / (pts.length * 3)) * 100) : null;
  }
  const val = Object.values(out).filter((n) => n != null);
  return { porArea: out, geral: val.length ? Math.round(val.reduce((x, y) => x + y, 0) / val.length) : 0 };
}

/**
 * Estimativas de impacto por ano, conservadoras e com a conta aberta. Precisa ser autossuficiente:
 * o mesmo código roda na tela (contador ao vivo) e no servidor.
 */
export function impacto(r, P) {
  const v = (id) => { const p = P.find((x) => x.id === id); const o = p && r[id] != null ? p.opcoes[r[id]] : null; return o ? o.v : null; };
  const fat = v('faturamento'); const ticket = v('ticket'); const out = [];
  const reais = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
  const pct = (n) => (n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  if (fat && v('c1') > 0 && v('c2') != null) {
    const valor = fat * 12 * v('c1') * v('c2');
    out.push({ area: 'credito', titulo: 'Vendas a prazo em atraso ou não pagas', valor,
      conta: `${reais(fat)} por mês × 12 meses × ${pct(v('c1'))} vendido a prazo × ${pct(v('c2'))} de atraso` });
  }
  if (ticket && v('a1') && v('a2') > 0) {
    const conv = v('v2') || 0.2;
    const valor = Math.min(v('a1') * 0.5 * v('a2') * 0.5 * conv * ticket * 12, fat ? fat * 12 * 0.1 : Infinity);
    out.push({ area: 'atendimento', titulo: 'Vendas perdidas pela demora na primeira resposta', valor,
      conta: `${v('a1').toLocaleString('pt-BR')} contatos por mês × metade de interessados novos × ${pct(v('a2') * 0.5)} que desistem pela demora × ${pct(conv)} de fechamento × ${reais(ticket)} por venda × 12 meses` });
  }
  const m1 = r.m1; const m2 = v('m2');
  if (fat && (m1 != null && m1 <= 1 || m2 == null && r.m2 != null || m2 != null && m2 < 0.05)) {
    const valor = fat * 12 * 0.02;
    out.push({ area: 'margem', titulo: 'Margem que uma precificação pelo custo completo costuma recuperar', valor,
      conta: `${reais(fat)} por mês × 12 meses × 2 pontos de margem (referência conservadora)` });
  }
  return { itens: out, total: out.reduce((s, i) => s + i.valor, 0) };
}

export const nivel = (n) => (n == null ? 'na' : n < 40 ? 'critico' : n < 70 ? 'atencao' : 'bom');
export const NIVEL_NOME = { critico: 'Crítico', atencao: 'Atenção', bom: 'Bom', na: 'Não se aplica' };
