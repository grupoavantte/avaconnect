// Relatório completo do diagnóstico (versão 2): parecer gerado pela IA a partir das respostas, com a biblioteca
// como reserva, página na tela e PDF enviado por e-mail. 100% automático.
import PDFDocument from 'pdfkit';
import { AI_MODE } from '../../ai.js';
import { AREAS, CONTEXTO, PERGUNTAS, visivel, notas as calcNotas, impacto as calcImpacto, nivel, NIVEL_NOME } from './banco.js';

const MODEL = process.env.ANTHROPIC_MODEL_RELATORIO || process.env.ANTHROPIC_MODEL_PREMIUM || process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

// Reserva: texto por área e nível, usado quando a IA não responde.
const BIB = {
  financeiro: { critico: 'O controle financeiro é informal. Sem saber o que entra e sai, a empresa paga juros, esquece cobranças e só percebe a falta de caixa quando ela chega.',
    atencao: 'Existe controle, mas sem rotina e sem previsão. Os números chegam atrasados para orientar decisões.', bom: 'O financeiro está organizado. O próximo passo é usar os dados para planejar, não só registrar.',
    acoes: [['Centralizar contas a pagar e a receber em um único sistema', '30 dias', 'Financeiro', 'Contas lançadas no mesmo dia'], ['Criar o fluxo de caixa projetado de 90 dias', '30 dias', 'Financeiro', 'Saldo previsto x realizado'], ['Definir pró-labore fixo e separar as contas pessoais', '60 dias', 'Dono', 'Retiradas fora do pró-labore']] },
  margem: { critico: 'O preço não nasce do custo real. É comum faturar bem, vender muito e não sobrar resultado no fim do mês.',
    atencao: 'A margem é conhecida só por aproximação. Alguns produtos podem estar dando prejuízo sem ninguém perceber.', bom: 'A margem é acompanhada. Vale revisar a precificação com frequência para proteger o resultado do aumento de custos.',
    acoes: [['Calcular o custo completo de cada produto ou serviço, com impostos e despesas', '30 dias', 'Financeiro', 'Margem de contribuição por produto'], ['Revisar a tabela de preços com uma margem mínima', '60 dias', 'Dono e comercial', 'Margem média das vendas'], ['Acompanhar a margem por produto todo mês', '90 dias', 'Financeiro', 'Ranking de lucro por produto']] },
  credito: { critico: 'O prazo é dado sem regra e a cobrança depende da memória de alguém. Parte do faturamento vira atraso e nunca volta ao caixa.',
    atencao: 'Existe algum controle, mas sem política escrita e sem régua de cobrança. O atraso cresce quando ninguém tem tempo de cobrar.', bom: 'Crédito e cobrança estão sob controle. O próximo passo é automatizar lembretes e acompanhar o atraso por cliente.',
    acoes: [['Escrever a política de crédito: quem pode comprar a prazo, limite e entrada', '30 dias', 'Dono e financeiro', 'Vendas a prazo dentro da política'], ['Criar a régua de cobrança: lembrete antes do vencimento e contato no atraso', '30 dias', 'Financeiro', 'Percentual em atraso'], ['Consultar o CPF ou CNPJ antes de toda venda a prazo', '60 dias', 'Comercial', 'Vendas a prazo com consulta']] },
  vendas: { critico: 'As vendas dependem do dono e os orçamentos ficam sem retorno. Muitas oportunidades se perdem por falta de acompanhamento, não por preço.',
    atencao: 'Existe acompanhamento, mas depende da memória das pessoas. Sem rotina, as oportunidades esfriam.', bom: 'O processo comercial está estruturado. O próximo passo é medir a conversão por etapa e por vendedor.',
    acoes: [['Registrar todo orçamento com responsável e data de retorno', '30 dias', 'Comercial', 'Orçamentos com retorno no prazo'], ['Definir a cadência de retorno: 2, 5 e 10 dias após o envio', '30 dias', 'Comercial', 'Taxa de fechamento'], ['Treinar a equipe para vender sem depender do dono', '90 dias', 'Dono', 'Vendas fechadas pela equipe']] },
  marketing: { critico: 'Os clientes novos chegam por acaso. Sem ação constante, o crescimento depende de indicação.',
    atencao: 'Há presença nas redes ou anúncios, mas sem medir quanto custa cada cliente. Não dá para saber o que funciona.', bom: 'O marketing é planejado. O próximo passo é investir mais nos canais com menor custo por cliente.',
    acoes: [['Definir o cliente ideal e a oferta principal', '30 dias', 'Dono e marketing', 'Contatos qualificados por mês'], ['Manter um calendário de conteúdo e anúncios', '60 dias', 'Marketing', 'Publicações e campanhas no prazo'], ['Medir o custo de cada cliente novo por canal', '90 dias', 'Marketing', 'Custo por cliente']] },
  atendimento: { critico: 'Interessados esperam horas pela primeira resposta e fecham com quem respondeu antes. Fora do horário, o atendimento simplesmente para.',
    atencao: 'O atendimento funciona no horário comercial, mas perde quem chama à noite e no fim de semana.', bom: 'O atendimento é rápido. O próximo passo é usar o histórico das conversas para vender mais.',
    acoes: [['Responder todo contato em poucos minutos, inclusive fora do horário', '30 dias', 'Atendimento', 'Tempo da primeira resposta'], ['Registrar cada contato com a origem e o motivo', '30 dias', 'Atendimento', 'Contatos registrados'], ['Criar respostas padrão para as dúvidas mais comuns', '60 dias', 'Atendimento', 'Contatos resolvidos no primeiro atendimento']] },
  processos: { critico: 'Cada um faz de um jeito e o conhecimento fica na cabeça das pessoas. Erros e retrabalho viram rotina.',
    atencao: 'Alguns processos estão definidos, mas sem documentação e sem treino. Quando alguém falta, a operação sofre.', bom: 'Os processos são padronizados. O próximo passo é medir e melhorar continuamente.',
    acoes: [['Mapear e escrever os 5 processos mais importantes', '30 dias', 'Gestor da operação', 'Processos documentados'], ['Treinar a equipe nos processos escritos', '60 dias', 'Gestor da operação', 'Erros e retrabalho por mês'], ['Revisar os processos a cada trimestre', '90 dias', 'Dono', 'Melhorias implantadas']] },
  pessoas: { critico: 'Ninguém sabe exatamente o que se espera dele e o desempenho não é acompanhado. A equipe trabalha muito e entrega pouco.',
    atencao: 'Há acompanhamento informal, sem metas claras para todos. Bons profissionais ficam sem direção.', bom: 'A equipe tem metas e acompanhamento. O próximo passo é um plano de crescimento para reter os melhores.',
    acoes: [['Escrever as funções e responsabilidades de cada cargo', '30 dias', 'Dono', 'Cargos com descrição'], ['Definir 2 ou 3 metas por pessoa', '60 dias', 'Gestores', 'Metas atingidas'], ['Fazer reunião mensal de resultados com a equipe', '90 dias', 'Dono', 'Reuniões realizadas']] },
  tecnologia: { critico: 'A empresa roda no papel, em planilhas soltas e no WhatsApp. A informação se perde e é digitada várias vezes.',
    atencao: 'Existe sistema, mas mal aproveitado e sem integração. A equipe trabalha para o sistema, não o contrário.', bom: 'Os sistemas estão integrados. O próximo passo é automatizar tarefas repetitivas.',
    acoes: [['Listar as informações digitadas mais de uma vez', '30 dias', 'Gestor da operação', 'Retrabalho de digitação'], ['Usar um sistema de gestão integrado para vendas, financeiro e estoque', '60 dias', 'Dono', 'Processos no sistema'], ['Automatizar lembretes, cobranças e relatórios', '90 dias', 'Gestor', 'Tarefas automatizadas']] },
  gestao: { critico: 'As decisões são tomadas pela intuição e a empresa depende do dono para tudo. Ela cresce até o limite da agenda dele.',
    atencao: 'Há algum acompanhamento, mas sem metas por área e sem indicadores semanais.', bom: 'A empresa tem metas e indicadores. O próximo passo é um plano estratégico de médio prazo.',
    acoes: [['Escolher 5 indicadores e acompanhar toda semana', '30 dias', 'Dono', 'Reunião semanal de indicadores'], ['Escrever as metas do ano por área', '60 dias', 'Dono e gestores', 'Metas acompanhadas'], ['Delegar decisões do dia a dia com regras claras', '90 dias', 'Dono', 'Decisões que não passam pelo dono']] },
};

/** Monta os dados do relatório a partir das respostas (sem IA). */
export function montar(diag) {
  const r = JSON.parse(diag.respostas || '{}');
  const ctx = Object.fromEntries(CONTEXTO.map((c) => [c.id, c.opcoes[r[c.id]]?.t || '']));
  const { porArea, geral } = calcNotas(r);
  const imp = calcImpacto(r, PERGUNTAS);
  const areas = AREAS.map((a) => {
    const nota = porArea[a.id]; const nv = nivel(nota);
    const respostas = a.perguntas.filter((p) => visivel(p, r, PERGUNTAS) && r[p.id] != null).map((p) => ({ pergunta: p.texto, resposta: p.opcoes[r[p.id]].t }));
    return { id: a.id, nome: a.nome, nota, nivel: nv, nivel_nome: NIVEL_NOME[nv], respostas, impacto: imp.itens.filter((i) => i.area === a.id),
      leitura: nv === 'na' ? 'Não se aplica à empresa, pelas respostas.' : BIB[a.id][nv],
      acoes: nv === 'na' ? [] : BIB[a.id].acoes.map(([acao, prazo, responsavel, indicador]) => ({ acao, prazo, responsavel, indicador })) };
  });
  const prioridades = areas.filter((a) => a.nota != null).sort((x, y) => x.nota - y.nota).slice(0, 3);
  const plano = [
    { semanas: 'Semanas 1 e 2', foco: prioridades[0]?.nome, tarefas: prioridades[0]?.acoes.slice(0, 1).map((x) => x.acao) || [] },
    { semanas: 'Semanas 3 e 4', foco: prioridades[0]?.nome, tarefas: prioridades[0]?.acoes.slice(1, 3).map((x) => x.acao) || [] },
    { semanas: 'Semanas 5 a 6', foco: prioridades[1]?.nome, tarefas: prioridades[1]?.acoes.slice(0, 2).map((x) => x.acao) || [] },
    { semanas: 'Semanas 7 a 8', foco: prioridades[1]?.nome, tarefas: prioridades[1]?.acoes.slice(2).map((x) => x.acao) || [] },
    { semanas: 'Semanas 9 a 10', foco: prioridades[2]?.nome, tarefas: prioridades[2]?.acoes.slice(0, 2).map((x) => x.acao) || [] },
    { semanas: 'Semanas 11 e 12', foco: 'Revisão e indicadores', tarefas: ['Medir os indicadores de cada ação e corrigir o que não andou', 'Definir as prioridades dos próximos 90 dias'] },
  ];
  const indicadores = prioridades.flatMap((p) => p.acoes.slice(0, 2).map((x) => ({ nome: x.indicador, meta: 'Definir a meta na primeira semana', frequencia: 'Semanal' })));
  return { empresa: r._empresa || 'Sua empresa', contexto: ctx, geral, areas, prioridades, impacto: imp, plano, indicadores,
    resumo: `A nota geral é ${geral} de 100. As prioridades são ${prioridades.map((p) => p.nome.toLowerCase()).join(', ')}.` };
}

/** Pede à IA o parecer personalizado e mescla com os dados. Devolve o JSON a guardar em relatorio_ia (ou null). */
export async function gerarParecerIA(diag) {
  if (AI_MODE === 'demo') return null;
  const d = montar(diag);
  const linhas = d.areas.map((a) => `## ${a.nome} (id ${a.id}) — nota ${a.nota ?? 'não se aplica'}\n${a.respostas.map((x) => `- ${x.pergunta} → ${x.resposta}`).join('\n')}`).join('\n\n');
  const imp = d.impacto.itens.map((i) => `- ${i.titulo}: R$ ${Math.round(i.valor).toLocaleString('pt-BR')} por ano (${i.conta})`).join('\n') || '- nenhuma estimativa';
  const prompt = `Você é um consultor sênior de gestão de pequenas e médias empresas no Brasil, fazendo um diagnóstico prévio por escrito.
Empresa: ${d.empresa}. Segmento: ${d.contexto.segmento}. Faturamento: ${d.contexto.faturamento} por mês. Valor médio por venda: ${d.contexto.ticket}. Equipe: ${d.contexto.equipe}.
Nota geral: ${d.geral}/100.

Respostas por área:
${linhas}

Estimativas de impacto já calculadas (use só estes números, não crie outros):
${imp}

Responda SOMENTE com JSON válido, sem texto fora dele, neste formato:
{"resumo": "4 a 5 frases: o momento da empresa, o que mais trava o crescimento e por onde começar",
 "areas": {"<id da área>": {"leitura": "2 a 3 frases sobre o que as respostas mostram e a causa provável, citando as respostas", "acoes": [{"acao": "ação prática e específica", "prazo": "30, 60 ou 90 dias", "responsavel": "quem executa", "indicador": "como medir que deu certo"}]}},
 "plano": [{"semanas": "Semanas 1 e 2", "foco": "área", "tarefas": ["tarefa"]}],
 "indicadores": [{"nome": "indicador", "meta": "meta sugerida", "frequencia": "semanal ou mensal"}]}
Regras: 3 ações por área aplicável (pule as áreas "não se aplica"); plano com 6 blocos cobrindo 12 semanas, começando pelas áreas de nota mais baixa; 6 indicadores.
Linguagem simples e direta, para o dono da empresa, sem jargão. Não prometa resultados, não invente números, médias de mercado nem fatos que não estejam nas respostas.
Não dê parecer contábil, jurídico ou tributário. Não use a palavra "dinheiro".`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 6000, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
  const data = await res.json();
  const txt = data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
  const j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  const s = (x, n = 600) => String(x ?? '').slice(0, n);
  const areas = {};
  for (const a of AREAS) {
    const x = j.areas?.[a.id];
    if (!x) continue;
    areas[a.id] = { leitura: s(x.leitura), acoes: (x.acoes || []).slice(0, 3).map((y) => ({ acao: s(y.acao, 200), prazo: s(y.prazo, 30), responsavel: s(y.responsavel, 60), indicador: s(y.indicador, 120) })) };
  }
  return { versao: 2, resumo: s(j.resumo, 1200), areas,
    plano: (j.plano || []).slice(0, 6).map((p) => ({ semanas: s(p.semanas, 40), foco: s(p.foco, 80), tarefas: (p.tarefas || []).slice(0, 4).map((t) => s(t, 160)) })),
    indicadores: (j.indicadores || []).slice(0, 8).map((i) => ({ nome: s(i.nome, 100), meta: s(i.meta, 100), frequencia: s(i.frequencia, 30) })) };
}

/** Dados finais do relatório: base calculada + parecer da IA por cima, quando houver. */
export function relatorio(diag) {
  const d = montar(diag);
  const ia = diag.relatorio_ia ? (() => { try { return JSON.parse(diag.relatorio_ia); } catch { return null; } })() : null;
  if (ia?.versao === 2) {
    if (ia.resumo) d.resumo = ia.resumo;
    for (const a of d.areas) { const x = ia.areas?.[a.id]; if (x && a.nivel !== 'na') { if (x.leitura) a.leitura = x.leitura; if (x.acoes?.length) a.acoes = x.acoes; } }
    if (ia.plano?.length) d.plano = ia.plano;
    if (ia.indicadores?.length) d.indicadores = ia.indicadores;
  }
  return d;
}

const COR = { critico: '#C0392B', atencao: '#D68910', bom: '#0A8F82', na: '#8A94A6' };
const reais = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');

/** Página do relatório (HTML completo, autônomo). */
export function paginaRelatorio(diag, { esc, agendar, pdf, credito }) {
  const d = relatorio(diag);
  const ord = [...d.areas].sort((a, b) => (a.nota ?? 999) - (b.nota ?? 999));
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Relatório do diagnóstico — ${esc(d.empresa)}</title><link rel="icon" href="/g/favicon-32.png">
<style>body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#F4F1EA;color:#0E1B2E;font-size:15px;line-height:1.55}
.top{background:#0E1B2E;color:#fff;padding:26px 20px 70px}.w{max-width:900px;margin:0 auto;padding:0 20px}.top .w{padding:0}
.top small{color:#12D8C4;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:12px}h1{font-size:30px;margin:6px 0 4px}h2{font-size:21px;margin:0 0 10px}h3{margin:0;font-size:17px}
.card{background:#fff;border-radius:16px;padding:20px 22px;margin:14px 0;box-shadow:0 2px 10px rgba(14,27,46,.06)}.hero{display:flex;gap:22px;align-items:center;margin-top:-56px}
.g{width:120px;height:120px;border-radius:50%;flex:0 0 120px;display:grid;place-items:center}.g div{width:92px;height:92px;border-radius:50%;background:#fff;display:grid;place-items:center;text-align:center}
.bar{display:grid;grid-template-columns:minmax(140px,230px) 1fr 44px;gap:10px;align-items:center;margin:7px 0;font-size:14px}.bar i{display:block;height:9px;border-radius:9px}.t{background:#E6EBF2;border-radius:9px}
.pill{font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;color:#fff}.resp{font-size:13px;color:#46546B;margin:8px 0}.resp li{margin:2px 0}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid #EEF1F5;padding:7px 6px;text-align:left;vertical-align:top}th{font-size:12px;color:#46546B;text-transform:uppercase}
.imp{background:#0E1B2E;color:#fff}.imp b{color:#12D8C4}.btn{display:inline-block;background:#12D8C4;color:#0E1B2E;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;margin:4px 6px 4px 0}
.note{font-size:12px;color:#6B7689}@media print{.no{display:none}.card{box-shadow:none;break-inside:avoid}}</style></head><body>
<div class="top"><div class="w"><small>Grupo Avantte · Diagnóstico empresarial</small><h1>${esc(d.empresa)}</h1><div style="color:#C9D2E0;font-size:14px">${esc([d.contexto.segmento, d.contexto.faturamento && 'faturamento: ' + d.contexto.faturamento + ' por mês', d.contexto.equipe && 'equipe ' + d.contexto.equipe.toLowerCase()].filter(Boolean).join(' · '))}</div></div></div>
<main class="w">
<div class="card hero"><div class="g" style="background:conic-gradient(${COR[nivel(d.geral)]} ${d.geral * 3.6}deg,#E6EBF2 0)"><div><div><b style="font-size:32px">${d.geral}</b><div style="font-size:11px;color:#46546B">de 100</div></div></div></div>
<div><h2>Parecer geral</h2><p style="margin:0">${esc(d.resumo)}</p></div></div>
<div class="no" style="margin:4px 0 8px">${pdf ? `<a class="btn" href="${pdf}">Baixar em PDF</a>` : ''}${agendar ? `<a class="btn" href="${agendar}" style="background:#0E1B2E;color:#fff">Agendar a reunião do plano de ação</a>` : ''}</div>
${d.impacto.itens.length ? `<div class="card imp"><h2 style="color:#fff">Impacto estimado: <b>${reais(d.impacto.total)} por ano</b></h2>${d.impacto.itens.map((i) => `<p style="margin:10px 0 0"><b>${reais(i.valor)}</b> · ${esc(i.titulo)}<br><span style="font-size:13px;color:#C9D2E0">${esc(i.conta)}</span></p>`).join('')}<p class="note" style="color:#93A0B8;margin-top:12px">Estimativas conservadoras com base nas faixas informadas. Não são promessa de resultado.</p></div>` : ''}
<div class="card"><h2>Nota por área</h2>${ord.map((a) => `<div class="bar"><span>${esc(a.nome)}</span><span class="t"><i style="width:${Math.max(a.nota ?? 0, 3)}%;background:${COR[a.nivel]}"></i></span><b style="text-align:right">${a.nota ?? '—'}</b></div>`).join('')}<p class="note">Crítico: abaixo de 40 · Atenção: de 40 a 69 · Bom: 70 ou mais</p></div>
<h2 style="margin:26px 0 4px">Parecer e ações por área</h2>
${ord.filter((a) => a.nivel !== 'na').map((a) => `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3>${esc(a.nome)}</h3><span class="pill" style="background:${COR[a.nivel]}">${a.nivel_nome} · ${a.nota}</span></div>
<ul class="resp">${a.respostas.map((x) => `<li>${esc(x.pergunta)} <b>${esc(x.resposta)}</b></li>`).join('')}</ul><p>${esc(a.leitura)}</p>
${a.impacto.map((i) => `<p style="background:#EFFCFA;border-radius:10px;padding:8px 12px;font-size:14px"><b>${reais(i.valor)} por ano</b> · ${esc(i.titulo)}</p>`).join('')}
<table><tr><th>Ação</th><th>Prazo</th><th>Responsável</th><th>Como medir</th></tr>${a.acoes.map((x) => `<tr><td>${esc(x.acao)}</td><td>${esc(x.prazo)}</td><td>${esc(x.responsavel)}</td><td>${esc(x.indicador)}</td></tr>`).join('')}</table></div>`).join('')}
<div class="card"><h2>Plano de ação de 90 dias</h2><table><tr><th>Quando</th><th>Foco</th><th>O que fazer</th></tr>${d.plano.map((p) => `<tr><td style="white-space:nowrap">${esc(p.semanas)}</td><td>${esc(p.foco)}</td><td>${p.tarefas.map((t) => esc(t)).join('<br>')}</td></tr>`).join('')}</table></div>
<div class="card"><h2>Indicadores para acompanhar</h2><table><tr><th>Indicador</th><th>Meta</th><th>Frequência</th></tr>${d.indicadores.map((i) => `<tr><td>${esc(i.nome)}</td><td>${esc(i.meta)}</td><td>${esc(i.frequencia)}</td></tr>`).join('')}</table></div>
<div class="card" style="background:#0E1B2E;color:#fff"><h2 style="color:#fff">Próximo passo: colocar o plano em prática</h2><p>Na reunião do plano de ação, um consultor da Avantte define com você por onde começar e como implantar cada prioridade.${credito ? ` <b style="color:#12D8C4">${esc(credito)}</b>` : ''}</p>${agendar ? `<a class="btn" href="${agendar}">Agendar a reunião</a>` : ''}</div>
<p class="note">Diagnóstico prévio de gestão, feito a partir das respostas informadas. Não substitui parecer contábil, jurídico ou tributário. Grupo Avantte · grupoavantte.com.br</p>
</main></body></html>`;
}

/** PDF do relatório (Buffer). */
export function pdfRelatorio(diag, { credito, agendarUrl } = {}) {
  const d = relatorio(diag);
  const ord = [...d.areas].sort((a, b) => (a.nota ?? 999) - (b.nota ?? 999));
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Diagnóstico — ${d.empresa}`, Author: 'Grupo Avantte' } });
  const partes = []; doc.on('data', (c) => partes.push(c));
  const fim = new Promise((ok) => doc.on('end', () => ok(Buffer.concat(partes))));
  const NAVY = '#0E1B2E'; const TEAL = '#0A8F82'; const W = doc.page.width - 96;
  const espaco = (h) => { if (doc.y + h > doc.page.height - 60) doc.addPage(); };
  const titulo = (t) => { espaco(60); doc.moveDown(0.6).font('Helvetica-Bold').fontSize(15).fillColor(NAVY).text(t); doc.moveDown(0.3); };
  const texto = (t, o = {}) => doc.font(o.b ? 'Helvetica-Bold' : 'Helvetica').fontSize(o.s || 10.5).fillColor(o.c || '#1d2433').text(t, { width: W, ...o });

  doc.rect(0, 0, doc.page.width, 130).fill(NAVY);
  doc.fillColor('#12D8C4').font('Helvetica-Bold').fontSize(10).text('GRUPO AVANTTE · DIAGNÓSTICO EMPRESARIAL', 48, 40);
  doc.fillColor('#FFFFFF').fontSize(22).text(d.empresa, 48, 58, { width: W });
  doc.fillColor('#C9D2E0').font('Helvetica').fontSize(10).text([d.contexto.segmento, d.contexto.faturamento && `faturamento: ${d.contexto.faturamento} por mês`, d.contexto.equipe && `equipe ${d.contexto.equipe.toLowerCase()}`].filter(Boolean).join(' · '), 48, 92, { width: W });
  doc.y = 150;
  doc.font('Helvetica-Bold').fontSize(13).fillColor(NAVY).text(`Nota geral: ${d.geral} de 100 (${NIVEL_NOME[nivel(d.geral)]})`);
  doc.moveDown(0.4); texto(d.resumo);
  if (d.impacto.itens.length) {
    titulo(`Impacto estimado: ${reais(d.impacto.total)} por ano`);
    for (const i of d.impacto.itens) { espaco(40); texto(`${reais(i.valor)} · ${i.titulo}`, { b: true }); texto(i.conta, { s: 9, c: '#46546B' }); doc.moveDown(0.3); }
    texto('Estimativas conservadoras com base nas faixas informadas. Não são promessa de resultado.', { s: 8.5, c: '#6B7689' });
  }
  titulo('Nota por área');
  for (const a of ord) {
    espaco(18); const y = doc.y;
    doc.font('Helvetica').fontSize(10).fillColor('#1d2433').text(a.nome, 48, y, { width: 170 });
    doc.roundedRect(225, y + 2, 260, 8, 4).fill('#E6EBF2');
    if (a.nota != null) doc.roundedRect(225, y + 2, Math.max(260 * a.nota / 100, 6), 8, 4).fill(COR[a.nivel]);
    doc.font('Helvetica-Bold').fillColor(NAVY).text(a.nota ?? '—', 495, y, { width: 50, align: 'right' });
    doc.y = y + 17;
  }
  doc.x = 48;
  titulo('Parecer e ações por área');
  for (const a of ord.filter((x) => x.nivel !== 'na')) {
    espaco(120);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(COR[a.nivel]).text(`${a.nome} · ${a.nivel_nome} · ${a.nota}`, 48, doc.y, { width: W });
    doc.moveDown(0.2);
    for (const x of a.respostas) texto(`• ${x.pergunta} — ${x.resposta}`, { s: 9, c: '#46546B' });
    doc.moveDown(0.3); texto(a.leitura);
    for (const i of a.impacto) { doc.moveDown(0.2); texto(`Impacto estimado: ${reais(i.valor)} por ano (${i.titulo})`, { b: true, s: 10, c: TEAL }); }
    doc.moveDown(0.3);
    a.acoes.forEach((x, n) => { espaco(36); texto(`${n + 1}. ${x.acao}`, { b: true, s: 10 }); texto(`Prazo: ${x.prazo} · Responsável: ${x.responsavel} · Como medir: ${x.indicador}`, { s: 9, c: '#46546B' }); doc.moveDown(0.2); });
    doc.moveDown(0.5);
  }
  titulo('Plano de ação de 90 dias');
  for (const p of d.plano) { espaco(50); texto(`${p.semanas} · ${p.foco}`, { b: true }); for (const t of p.tarefas) texto(`• ${t}`, { s: 10 }); doc.moveDown(0.4); }
  titulo('Indicadores para acompanhar');
  for (const i of d.indicadores) { espaco(26); texto(i.nome, { b: true, s: 10 }); texto(`Meta: ${i.meta} · ${i.frequencia}`, { s: 9, c: '#46546B' }); doc.moveDown(0.2); }
  titulo('Próximo passo');
  texto(`Na reunião do plano de ação, um consultor da Avantte define com você por onde começar e como implantar cada prioridade.${credito ? ` ${credito}` : ''}`);
  if (agendarUrl) { doc.moveDown(0.4); doc.font('Helvetica-Bold').fontSize(10.5).fillColor(TEAL).text('Agendar a reunião', { link: agendarUrl, underline: true }); }
  doc.moveDown(1); texto('Diagnóstico prévio de gestão, feito a partir das respostas informadas. Não substitui parecer contábil, jurídico ou tributário. Grupo Avantte · grupoavantte.com.br', { s: 8.5, c: '#6B7689' });
  doc.end();
  return fim;
}
