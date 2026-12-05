// Diagnóstico prévio feito por IA dentro do site do Grupo Avantte (versão 2, nov/2026).
// Questionário adaptativo e envolvente → resultado grátis com amostra e impacto estimado → pagamento →
// relatório completo gerado pela IA na tela e em PDF por e-mail → agendamento da reunião do plano de ação.
import crypto from 'node:crypto';
import express from 'express';
import { db, logActivity } from '../db.js';
import { HANDLERS } from '../ganchos.js';
import { upsertLeadDiagnostico } from '../diagnostico.js';
import { criarCobrancaDiagnostico } from '../payments.js';
import { sendEmail } from '../email.js';
import { enviarModelo } from '../modelos.js';
import { normalizarTelefone } from '../canais.js';
import { eventoMetaBg, contextoReq } from '../rastreio.js';
import { sugerirHorarios, horariosLivres, agendarReuniao, rotuloHorario } from '../vendas.js';
import { linksConvite } from '../agenda.js';
import { AREAS, PERGUNTAS, visivel, notas as calcNotas, impacto as calcImpacto, nivel, NIVEL_NOME } from './diag/banco.js';
import { montar, relatorio, gerarParecerIA, paginaRelatorio, pdfRelatorio } from './diag/relatorio.js';

if (!db.prepare('PRAGMA table_info(diagnostics)').all().some((c) => c.name === 'origem')) db.exec('ALTER TABLE diagnostics ADD COLUMN origem TEXT');
if (!db.prepare('PRAGMA table_info(diagnostics)').all().some((c) => c.name === 'lembretes_off')) db.exec('ALTER TABLE diagnostics ADD COLUMN lembretes_off INTEGER DEFAULT 0');

const GRUPO = () => (process.env.GRUPO_URL || 'https://grupoavantte.com.br').replace(/\/$/, '');
const avantte = () => db.prepare("SELECT * FROM tenants WHERE nome LIKE 'Avantte%' COLLATE NOCASE ORDER BY id LIMIT 1").get();
const porToken = (t) => db.prepare("SELECT * FROM diagnostics WHERE token = ? AND origem = 'site'").get(String(t || ''));
const comoGrupo = (t) => ({ ...t, email_remetente_nome: 'Grupo Avantte' });
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const reais = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COR = { critico: '#C0392B', atencao: '#D68910', bom: '#0A8F82', na: '#8A94A6' };
const tentativas = new Map();
const limitar = (ip) => { const a = (tentativas.get(ip) || []).filter((t) => Date.now() - t < 3600e3); a.push(Date.now()); tentativas.set(ip, a); return a.length > 6; };
const versao2 = (d) => { try { return 'f1' in JSON.parse(d.respostas || '{}'); } catch { return false; } };

/** Texto do abatimento na consultoria (30 dias a partir do pagamento). */
export function textoCredito(diag) {
  const base = diag.pago_em ? new Date(diag.pago_em.replace(' ', 'T') + 'Z') : new Date();
  const ate = new Date(base.getTime() + 30 * 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  return `Os ${brl(diag.valor)} deste relatório são abatidos do valor da consultoria se você contratar até ${ate}.`;
}

const botao = (href, txt, cor = '#12D8C4', txtCor = '#0E1B2E') => `<a href="${href}" style="display:inline-block;background:${cor};color:${txtCor};font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none">${txt}</a>`;
const emailHtml = (miolo) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d2433;max-width:600px">
<div style="background:#0E1B2E;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-weight:700">Grupo Avantte · Diagnóstico empresarial</div>
<div style="border:1px solid #E6EBF2;border-top:0;padding:22px;border-radius:0 0 12px 12px">${miolo}</div>
<p style="font-size:13px;color:#46546B;margin:14px 0 4px">📲 Conteúdo de gestão toda semana: <a href="https://www.instagram.com/grupo.avantte/" style="color:#0A8F82;font-weight:700">siga @grupo.avantte no Instagram</a></p>
<p style="font-size:12px;color:#8A94A6">AVANTTE ASSESSORIA EMPRESARIAL LTDA · contato@grupoavantte.com.br</p></div>`;

/** E-mail do relatório liberado, com o PDF anexo. */
export async function emailRelatorioLiberado(tenant, contact, diag) {
  if (!contact?.email) return;
  const d = montar(diag);
  const pdf = await pdfRelatorio(diag, { credito: textoCredito(diag), agendarUrl: `${GRUPO()}/diagnostico/agendar/${diag.token}` });
  const nomeArq = d.empresa.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'empresa';
  await sendEmail(comoGrupo(tenant), { to: contact.email, subject: `Relatório completo e plano de ação — ${d.empresa}`,
    attachments: [{ filename: `diagnostico-${nomeArq}.pdf`, content: pdf.toString('base64') }],
    html: emailHtml(`<p>Olá, ${escH(contact.nome?.split(' ')[0] || '')}!</p><p>Pagamento confirmado. O relatório completo de <b>${escH(d.empresa)}</b> segue em PDF neste e-mail e também está disponível na tela:</p>
<p>${botao(`${GRUPO()}/diagnostico/relatorio/${diag.token}`, 'Abrir o relatório completo')}</p>
<hr style="border:0;border-top:1px solid #E6EBF2;margin:20px 0">
<p><b>Próximo passo: a reunião do plano de ação.</b><br>Um consultor da Avantte define com você por onde começar e como implantar cada prioridade.</p>
<p style="background:#EFFCFA;border-radius:10px;padding:10px 14px">${escH(textoCredito(diag))}</p>
<p>${botao(`${GRUPO()}/diagnostico/agendar/${diag.token}`, 'Agendar minha reunião', '#0E1B2E', '#fff')}</p>`),
    text: `Relatório: ${GRUPO()}/diagnostico/relatorio/${diag.token}\nAgende a reunião: ${GRUPO()}/diagnostico/agendar/${diag.token}\n${textoCredito(diag)}` });
}

/** Gera o parecer da IA (uma vez) e envia o relatório por e-mail. Chamado quando o pagamento é confirmado. */
export async function liberarRelatorioSite(tenant, contact, diag) {
  if (!diag.relatorio_ia) {
    try {
      const ia = await gerarParecerIA(diag);
      if (ia) db.prepare('UPDATE diagnostics SET relatorio_ia = ? WHERE id = ?').run(JSON.stringify(ia), diag.id);
    } catch (e) { console.error('[diagnostico-web] parecer da IA falhou, relatório usa a biblioteca', e.message); }
  }
  await emailRelatorioLiberado(tenant, contact, db.prepare('SELECT * FROM diagnostics WHERE id = ?').get(diag.id));
}


// ---------------- Lembretes para quem viu o resultado e não liberou o relatório ----------------
/** Data/hora UTC (formato SQLite) daqui a `horas`, empurrada para o horário comercial de Brasília (9h–19h). */
function horarioComercial(horas) {
  const d = new Date(Date.now() + horas * 3600e3);
  const hBR = (d.getUTCHours() + 21) % 24; // UTC-3
  if (hBR < 9) d.setUTCHours(d.getUTCHours() + (9 - hBR));
  else if (hBR >= 19) d.setUTCHours(d.getUTCHours() + (24 - hBR + 9));
  return d.toISOString().slice(0, 19).replace('T', ' ');
}
export function agendarLembreteDiag(diagId, n, horas) {
  db.prepare("INSERT INTO jobs (tipo, payload, executar_em) VALUES ('diag_site_lembrete', ?, ?)").run(JSON.stringify({ diagnostic_id: diagId, n }), horarioComercial(horas));
}
const rodapeSair = (diag) => `<p style="font-size:12px;color:#8A94A6;margin-top:18px">Não quer mais receber lembretes sobre este diagnóstico? <a href="${GRUPO()}/diagnostico/sair/${diag.token}" style="color:#8A94A6">Clique aqui</a>.</p>`;

HANDLERS.diag_site_lembrete = async ({ diagnostic_id, n }) => {
  const diag = db.prepare("SELECT * FROM diagnostics WHERE id = ? AND origem = 'site'").get(diagnostic_id);
  if (!diag) return 'diagnóstico não encontrado';
  if (diag.status === 'pago') return 'já pago';
  if (diag.lembretes_off) return 'cliente pediu para não receber';
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(diag.tenant_id);
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(diag.contact_id);
  if (!contact?.email) return 'sem e-mail';
  const d = relatorio(diag);
  const nome = escH(contact.nome?.split(' ')[0] || '');
  const urlRes = `${GRUPO()}/diagnostico/resultado/${diag.token}#relatorio`;
  const valor = brl(diag.valor);
  const ord = [...d.areas].filter((a) => a.nota != null).sort((a, b) => a.nota - b.nota);
  const area = ord.find((a) => a.impacto?.length) || ord[0];
  let subject, miolo;
  if (n === 1) {
    const ac = area?.acoes?.[0];
    subject = `${d.empresa}: o ponto mais urgente é ${area.nome.toLowerCase()}`;
    miolo = `<p>Olá, ${nome}!</p><p>Você fez o diagnóstico de <b>${escH(d.empresa)}</b>. A área mais crítica foi <b>${escH(area.nome)}</b>, com nota <b>${area.nota}/100</b>.</p>
${area.leitura ? `<p style="border-left:3px solid #12D8C4;padding-left:12px;color:#46546B">${escH(area.leitura)}</p>` : ''}
${area.impacto?.length ? `<p>Só nessa área, a estimativa é de <b>${reais(area.impacto.reduce((s, i) => s + i.valor, 0))} por ano</b>.</p>` : ''}
${ac ? `<p><b>Por onde começar:</b> ${escH(ac.acao)} (prazo: ${escH(ac.prazo)}).</p>` : ''}
<p>No relatório completo estão o parecer das outras áreas, as ações com responsável e indicador e o plano de 90 dias na ordem certa.</p>
<p>${botao(urlRes, `Liberar o relatório completo (${valor})`)}</p>`;
  } else {
    subject = `O plano de 90 dias de ${d.empresa}`;
    const blocos = [];
    for (const b of (d.plano || []).filter((x) => x.foco)) {
      const nums = String(b.semanas).match(/\d+/g) || [];
      const ult = blocos[blocos.length - 1];
      if (ult && ult.foco === b.foco) ult.fim = nums[nums.length - 1]; else blocos.push({ foco: b.foco, ini: nums[0], fim: nums[nums.length - 1], tarefa: b.tarefas?.[0] });
    }
    const foco = blocos.slice(0, 3).map((x) => `<li><b>Semanas ${x.ini} a ${x.fim}:</b> ${escH(x.foco)}${x.tarefa ? `, começando por: ${escH(x.tarefa.charAt(0).toLowerCase() + x.tarefa.slice(1))}` : ''}</li>`).join('');
    miolo = `<p>Olá, ${nome}!</p><p>O diagnóstico de <b>${escH(d.empresa)}</b> deu nota <b>${d.geral}/100</b>${d.impacto.total ? ` e um impacto estimado de <b>${reais(d.impacto.total)} por ano</b>` : ''}.</p>
<p>O plano de ação começa assim:</p><ul>${foco}</ul>
<p>O relatório completo detalha cada semana, com ações, responsáveis e indicadores, e chega em PDF no seu e-mail.</p>
<p style="background:#EFFCFA;border-radius:10px;padding:10px 14px">Os ${valor} são 100% abatidos do valor da consultoria se você contratar em até 30 dias.</p>
<p>${botao(urlRes, 'Liberar meu relatório completo')}</p>`;
  }
  await sendEmail(comoGrupo(tenant), { to: contact.email, subject, html: emailHtml(miolo + rodapeSair(diag)),
    text: `${subject}\nLibere o relatório completo: ${urlRes}\nPara não receber mais: ${GRUPO()}/diagnostico/sair/${diag.token}` });
  const lead = db.prepare('SELECT id FROM leads WHERE tenant_id = ? AND contact_id = ?').get(tenant.id, contact.id);
  if (lead) logActivity(tenant.id, lead.id, `Lembrete ${n} do diagnóstico enviado por e-mail (relatório ainda não liberado)`, { autor: 'sistema' });
  if (n === 1) agendarLembreteDiag(diag.id, 2, 48);
  return 'enviado';
};

// ---------------- Diagnóstico começado e não terminado ----------------
// O contato é salvo assim que a pessoa preenche nome, e-mail e WhatsApp (status 'iniciado_site').
// Se ela parar no meio, recebe um lembrete com o link para continuar de onde parou.
export const INICIADO = 'iniciado_site';
function ordemRespondida(r) {
  let i = 0;
  for (const p of PERGUNTAS) { if (!visivel(p, r, PERGUNTAS)) continue; if (r[p.id] == null) break; i++; }
  return i;
}
function faltam(diag) {
  let r = {}; try { r = JSON.parse(diag.respostas || '{}'); } catch {}
  const vis = PERGUNTAS.filter((p) => visivel(p, r, PERGUNTAS));
  return Math.max(1, vis.length - ordemRespondida(r));
}
export function agendarRetomadaDiag(diagId, n, horas) {
  const quando = n === 1 ? new Date(Date.now() + horas * 3600e3).toISOString().slice(0, 19).replace('T', ' ') : horarioComercial(horas);
  db.prepare("INSERT INTO jobs (tipo, payload, executar_em) VALUES ('diag_site_retomar', ?, ?)").run(JSON.stringify({ diagnostic_id: diagId, n }), quando);
}
HANDLERS.diag_site_retomar = async ({ diagnostic_id, n }) => {
  const diag = db.prepare("SELECT * FROM diagnostics WHERE id = ? AND origem = 'site'").get(diagnostic_id);
  if (!diag) return 'diagnóstico não encontrado';
  if (diag.status !== INICIADO) return 'já concluído';
  if (diag.lembretes_off) return 'cliente pediu para não receber';
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(diag.tenant_id);
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(diag.contact_id);
  let r = {}; try { r = JSON.parse(diag.respostas || '{}'); } catch {}
  const empresa = r._empresa || 'sua empresa';
  const nome1 = (contact.nome || '').split(' ')[0];
  const url = `${GRUPO()}/diagnostico/continuar/${diag.token}`;
  const falta = faltam(diag);
  const feitos = [];
  if (contact.email) {
    const subject = n === 1 ? `${nome1 ? nome1 + ', o' : 'O'} diagnóstico de ${empresa} ficou pela metade` : `Faltam ${falta} perguntas para o diagnóstico de ${empresa}`;
    const miolo = n === 1
      ? `<p>Olá, ${escH(nome1)}!</p><p>Você começou o diagnóstico de <b>${escH(empresa)}</b> e parou no meio. Suas respostas estão salvas: ${falta <= 3 ? 'falta muito pouco' : `faltam ${falta} perguntas rápidas`}.</p><p>No final, você vê na hora a nota de cada área, o impacto estimado por ano e o parecer da área mais crítica.</p><p>${botao(url, 'Continuar de onde parei')}</p>`
      : `<p>Olá, ${escH(nome1)}!</p><p>O diagnóstico de <b>${escH(empresa)}</b> continua salvo, esperando por você. São só ${falta} perguntas de um toque para ver onde a empresa está perdendo resultado.</p><p>${botao(url, 'Terminar meu diagnóstico')}</p>`;
    await sendEmail(comoGrupo(tenant), { to: contact.email, subject, html: emailHtml(miolo + rodapeSair(diag)),
      text: `${subject}\nContinue de onde parou: ${url}\nPara não receber mais: ${GRUPO()}/diagnostico/sair/${diag.token}` });
    feitos.push('e-mail');
  }
  if (n === 1 && contact.telefone && await enviarModelo(tenant, contact.telefone, 'ava_lead_formulario', [nome1 || 'tudo bem', 'Grupo Avantte', `o diagnóstico de ${empresa}, que ficou pela metade. Para continuar: ${url}`]).catch(() => false)) feitos.push('WhatsApp');
  const lead = db.prepare('SELECT id FROM leads WHERE tenant_id = ? AND contact_id = ?').get(tenant.id, contact.id);
  if (lead && feitos.length) logActivity(tenant.id, lead.id, `Lembrete ${n} para terminar o diagnóstico enviado por ${feitos.join(' e ')} (faltavam ${falta} perguntas)`, { autor: 'sistema' });
  if (n === 1) agendarRetomadaDiag(diag.id, 2, 24);
  return feitos.length ? 'enviado: ' + feitos.join(', ') : 'sem canal';
};

/** h = helpers do site: { pagina, esc, faqHtml, BASE, EMPRESA, OK } */
export function criarDiagnosticoWeb(h) {
  const { esc } = h;

  // ---------------- Questionário ----------------
  function paginaQuestionario() {
    const P = PERGUNTAS.map((p) => ({ id: p.id, area: p.area, texto: p.texto, se: p.se || null, opcoes: p.opcoes.map((o) => ({ t: o.t, s: o.s ?? null, v: o.v ?? null, c: o.c || null })) }));
    const A = [{ id: 'empresa', nome: 'Sua empresa' }, ...AREAS.map((a) => ({ id: a.id, nome: a.nome }))];
    const faq = [['O que é avaliado?', `${AREAS.length} áreas da gestão: ${AREAS.map((a) => a.nome.toLowerCase()).join(', ')}.`],
      ['Quanto custa?', 'O diagnóstico é gratuito: você vê na hora a nota geral, a nota de cada área, o impacto estimado e o parecer completo da área mais crítica. O relatório completo é opcional, e o valor aparece no final, antes de qualquer pagamento.'],
      ['Quem faz a análise?', 'A inteligência artificial da Avantte, com o método de consultoria do grupo. As estimativas de impacto são calculadas a partir das faixas que você informar, com a conta aberta.'],
      ['Meus dados ficam protegidos?', 'Sim. As respostas são usadas só para montar o seu diagnóstico, conforme a LGPD e a nossa política de privacidade.']];
    const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Diagnóstico prévio com IA</div><h1>Uma consultoria prévia da sua empresa, <em>em 8 minutos.</em></h1>
<p class="lead">A IA da Avantte conduz uma entrevista sobre ${AREAS.length} áreas da gestão, calcula quanto as falhas podem estar custando por ano e entrega o parecer da área mais crítica na hora. Grátis.</p>
<div class="tags">${AREAS.map((a) => `<a style="pointer-events:none">${esc(a.nome)}</a>`).join('')}</div></div>
<div><form class="form" id="dg" novalidate><h3>Vamos começar</h3>
<label>Seu nome<input name="nome" autocomplete="name" required maxlength="120"></label>
<label>Empresa<input name="empresa" autocomplete="organization" required maxlength="160"></label>
<label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="160" placeholder="voce@empresa.com.br"></label>
<label>WhatsApp<input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="(11) 99999-9999"></label>
<label class="ok"><input type="checkbox" name="consentimento" value="sim" required><span>Autorizo o uso das respostas para o diagnóstico e o contato por e-mail e WhatsApp sobre o resultado, conforme a <a href="/privacidade">política de privacidade</a>.</span></label>
<input class="hp" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="dg-erro" aria-live="polite"></p>
<button class="btn" type="submit">Começar o diagnóstico</button><p style="font-size:12px;color:#46546B;margin:6px 0 0">Cerca de 30 perguntas rápidas, de um toque. Dá para continuar depois de onde parou.</p></form></div></div></div>
<div id="qz" hidden><div class="qz-in">
<div class="qz-top"><button type="button" class="qz-voltar" aria-label="Voltar">←</button><div class="qz-areas"></div><div class="qz-imp" title="Estimativa calculada a partir das suas respostas">Impacto encontrado<b>R$ 0</b><span>por ano</span></div></div>
<div class="qz-barra"><i></i></div>
<div class="qz-card"><div class="eyebrow qz-area"></div><h2 class="qz-texto"></h2><div class="qz-opcoes"></div><div class="qz-ava" hidden><span class="qz-av">AVA</span><p></p><button type="button" class="btn qz-seguir">Continuar</button></div></div>
<div class="qz-fim" hidden><div class="eyebrow">Área concluída</div><h2 class="qz-fim-t"></h2><p class="qz-fim-p"></p><button type="button" class="btn qz-prox">Próxima área</button></div>
<div class="qz-envio" hidden><h2>A IA está analisando as suas respostas…</h2><p>Cruzando as ${AREAS.length} áreas e calculando o impacto. Leva alguns segundos.</p></div>
</div></div>
<section class="sec"><h2>Como funciona</h2><div class="grid">
<div class="card"><div class="num">01</div><h3>Entrevista com a IA</h3><p>Perguntas objetivas sobre ${AREAS.length} áreas. A IA pula o que não se aplica à sua empresa.</p></div>
<div class="card"><div class="num">02</div><h3>Resultado na hora</h3><p>Nota de cada área, impacto estimado por ano e o parecer completo da área mais crítica. Grátis, na tela e no seu e-mail.</p></div>
<div class="card dark"><div class="num">03</div><h3>Relatório e plano de ação</h3><p>Se quiser, libere o parecer de todas as áreas, as ações com prazo e responsável, o plano de 90 dias e os indicadores, em PDF.</p></div></div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${h.faqHtml(faq)}</section>
<style>
#qz{position:fixed;inset:0;z-index:50;background:#0E1B2E;color:#fff;overflow:auto}#qz .qz-in{max-width:760px;margin:0 auto;padding:18px 18px 60px}
.qz-top{display:flex;gap:12px;align-items:center}.qz-voltar{border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;border-radius:10px;width:40px;height:36px;font-size:18px;cursor:pointer}
.qz-areas{flex:1;display:flex;gap:4px}.qz-areas i{flex:1;height:5px;border-radius:9px;background:rgba(255,255,255,.18)}.qz-areas i.ok{background:#12D8C4}.qz-areas i.at{background:#7FEFE2}
.qz-imp{text-align:right;font-size:11px;color:#C9D2E0;line-height:1.2}.qz-imp b{display:block;font-size:20px;color:#12D8C4;transition:transform .3s}.qz-imp b.pulse{transform:scale(1.18)}.qz-imp span{font-size:10px}
.qz-barra{height:4px;background:rgba(255,255,255,.12);border-radius:9px;margin:14px 0 26px;overflow:hidden}.qz-barra i{display:block;height:100%;background:#12D8C4;transition:width .3s}
.qz-card h2,.qz-fim h2,.qz-envio h2{color:#fff;font-size:clamp(22px,3.2vw,30px);margin:6px 0 18px;line-height:1.25}
.qz-opcoes{display:grid;gap:10px}.qz-opcoes button{text-align:left;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.18);color:#fff;border-radius:14px;padding:15px 18px;font:inherit;font-size:16px;cursor:pointer;transition:all .15s}
.qz-opcoes button:hover{border-color:#12D8C4;background:rgba(18,216,196,.08)}.qz-opcoes button.sel{border-color:#12D8C4;background:rgba(18,216,196,.18)}
.qz-ava{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-top:18px;background:rgba(18,216,196,.1);border:1px solid rgba(18,216,196,.35);border-radius:14px;padding:14px 16px;animation:aparece .25s}
.qz-ava p{flex:1 1 300px;margin:0;font-size:15px;color:#E6FFFB}.qz-av{background:#12D8C4;color:#0E1B2E;font-weight:800;font-size:11px;border-radius:8px;padding:5px 7px}
.qz-fim{animation:aparece .3s}.qz-fim p{color:#C9D2E0;font-size:16px}@keyframes aparece{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.dg-erro{color:#B3261E;font-size:13px;min-height:1em;margin:0}.qz-ava[hidden],.qz-card[hidden],.qz-fim[hidden],.qz-envio[hidden]{display:none}</style>
<script>(()=>{const P=${JSON.stringify(P)};const A=${JSON.stringify(A)};
${visivel.toString()}
${calcImpacto.toString()}
const K='avt_diag_v2';let st={dados:null,r:{},i:0};try{st=Object.assign(st,JSON.parse(localStorage.getItem(K)||'{}'))}catch(e){}
const salvar=()=>{try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}};
const sync=(beacon)=>{if(!st.token)return;const b=JSON.stringify({respostas:st.r});const u='/diagnostico/progresso/'+st.token;try{if(beacon&&navigator.sendBeacon)navigator.sendBeacon(u,new Blob([b],{type:'application/json'}));else fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:b,keepalive:true}).catch(()=>{})}catch(e){}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')sync(true)});
const f=document.getElementById('dg');const qz=document.getElementById('qz');const $=(s)=>qz.querySelector(s);
const lista=()=>P.filter(p=>visivel(p,st.r,P));
const GEN={0:'Anotei como ponto crítico. Vou detalhar o porquê no parecer.',1:'Entendi. Aqui tem bastante espaço para melhorar.',2:'Bom. Dá para ir além, e vou mostrar como.',3:'Ótimo, esse é um ponto forte da empresa.'};
let ultimoImp=0;
function atualizaImp(){const v=impacto(st.r,P).total;const b=$('.qz-imp b');b.textContent='R$ '+Math.round(v).toLocaleString('pt-BR');if(v>ultimoImp){b.classList.add('pulse');setTimeout(()=>b.classList.remove('pulse'),350)}ultimoImp=v;}
function areasBarra(areaAtual){const ids=A.map(a=>a.id);const iA=ids.indexOf(areaAtual);$('.qz-areas').innerHTML=A.map((a,k)=>'<i class="'+(k<iA?'ok':k===iA?'at':'')+'" title="'+a.nome+'"></i>').join('');}
function mostrar(){const L=lista();if(st.i>=L.length)return enviar();const p=L[st.i];const area=A.find(a=>a.id===p.area);
['.qz-fim','.qz-envio'].forEach(s=>$(s).hidden=true);$('.qz-card').hidden=false;$('.qz-ava').hidden=true;
areasBarra(p.area);$('.qz-barra i').style.width=(st.i/L.length*100)+'%';$('.qz-area').textContent=area.nome+' · pergunta '+(st.i+1)+' de '+L.length;$('.qz-texto').textContent=p.texto;
const o=$('.qz-opcoes');o.innerHTML='';p.opcoes.forEach((op,k)=>{const b=document.createElement('button');b.type='button';b.textContent=op.t;if(st.r[p.id]===k)b.className='sel';b.onclick=()=>responder(p,k,b);o.appendChild(b);});
atualizaImp();qz.scrollTop=0;}
let tmr;function responder(p,k,b){clearTimeout(tmr);st.r[p.id]=k;salvar();$('.qz-opcoes').querySelectorAll('button').forEach(x=>x.classList.toggle('sel',x===b));atualizaImp();
const op=p.opcoes[k];const msg=op.c||(p.area!=='empresa'&&op.s!=null&&(st.i%3===1||op.s===0)?GEN[op.s]:null);
if(msg){$('.qz-ava p').textContent=msg;$('.qz-ava').hidden=false;tmr=setTimeout(avancar,op.c?3200:1800);}else tmr=setTimeout(avancar,320);}
function avancar(){clearTimeout(tmr);const L=lista();const atual=L[st.i];st.i++;salvar();if(st.i%3===0)sync();const prox=L[st.i];
if(prox&&atual&&prox.area!==atual.area&&atual.area!=='empresa')return fimArea(atual.area,prox.area);mostrar();}
function fimArea(id,prox){const L=P.filter(p=>p.area===id&&visivel(p,st.r,P));const pts=L.map(p=>p.opcoes[st.r[p.id]]&&p.opcoes[st.r[p.id]].s).filter(s=>s!=null);
const nota=pts.length?Math.round(pts.reduce((a,b)=>a+b,0)/(pts.length*3)*100):null;const imp=impacto(st.r,P).itens.filter(i=>i.area===id);const crit=pts.filter(s=>s<=1).length;
$('.qz-card').hidden=true;$('.qz-fim').hidden=false;$('.qz-fim-t').textContent=A.find(a=>a.id===id).nome+(nota!=null?': nota '+nota+' de 100':'');
$('.qz-fim-p').textContent=(imp.length?'Impacto estimado nesta área: R$ '+Math.round(imp[0].valor).toLocaleString('pt-BR')+' por ano. ':'')+(crit?crit+(crit>1?' pontos que pedem atenção.':' ponto que pede atenção.'):'Nenhum ponto crítico aqui.');
$('.qz-prox').textContent='Próxima: '+A.find(a=>a.id===prox).nome+' →';$('.qz-prox').onclick=mostrar;areasBarra(prox);}
$('.qz-seguir').onclick=avancar;
$('.qz-voltar').onclick=()=>{clearTimeout(tmr);if(st.i>0){st.i--;salvar();mostrar();}else{qz.hidden=true;document.body.style.overflow='';document.body.classList.remove('qz-on');}};
const erro=(t)=>f.querySelector('.dg-erro').textContent=t||'';
if(st.dados){['nome','empresa','email','whatsapp'].forEach(c=>{if(st.dados[c])f.elements[c].value=st.dados[c]});if(st.dados.consentimento)f.elements.consentimento.checked=true;if(st.i>0)f.querySelector('button[type=submit]').textContent='Continuar de onde parei';}
f.onsubmit=(e)=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));
for(const c of ['nome','empresa','email','whatsapp'])if(!String(d[c]||'').trim()){erro('Preencha todos os campos para começar.');return;}
if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(d.email)){erro('Confira o e-mail.');return;}if(String(d.whatsapp).replace(/\\D/g,'').length<10){erro('Confira o WhatsApp com DDD.');return;}if(!d.consentimento){erro('Marque a autorização para receber o resultado por e-mail.');return;}
erro('');const novo=!st.token;st.dados=d;salvar();qz.hidden=false;document.body.style.overflow='hidden';document.body.classList.add('qz-on');mostrar();
if(novo){fetch('/diagnostico/iniciar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dados:Object.assign({},d,{_utm:(function(){try{return JSON.parse(localStorage.getItem('avt_utm')||'{}')}catch(x){return {}}})()})})}).then(x=>x.json()).then(j=>{if(j&&j.token){st.token=j.token;salvar();sync();try{window.avtLead&&avtLead('Diagnóstico iniciado','diag-ini-'+j.token)}catch(x){}}}).catch(()=>{});}};
if(st.dados&&/[?&]continuar=1/.test(location.search)){history.replaceState(null,'','/diagnostico');f.requestSubmit?f.requestSubmit():f.onsubmit(new Event('submit'));}
async function enviar(){$('.qz-card').hidden=true;$('.qz-fim').hidden=true;$('.qz-envio').hidden=false;$('.qz-barra i').style.width='100%';
try{const x=await fetch('/diagnostico/enviar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dados:st.dados,respostas:st.r,token:st.token||null})});const j=await x.json();
if(!x.ok)throw new Error(j.erro||'Falha');try{var tk=String(j.url).split('/').pop();window.fbq&&fbq('track','CompleteRegistration',{content_name:'Diagnóstico concluído'},{eventID:'diag-fim-'+tk});window.gtag&&gtag('event','sign_up',{method:'diagnostico'})}catch(e){}try{localStorage.removeItem(K)}catch(e){}location.href=j.url;}
catch(e){$('.qz-envio').innerHTML='<h2>Não conseguimos salvar agora.</h2><p>'+e.message+'. Suas respostas estão guardadas.</p><button class="btn" onclick="location.reload()">Tentar de novo</button>';}}})();</script>`;
    return h.pagina({ rota: '/diagnostico', titulo: 'Diagnóstico empresarial com IA, grátis | Grupo Avantte',
      descricao: `Uma consultoria prévia feita por IA: ${AREAS.length} áreas da gestão, impacto estimado por ano e o parecer da área mais crítica. Grátis, em cerca de 8 minutos.`,
      corpo, produto: 'Avantte Consultoria' });
  }

  // ---------------- Recebe as respostas ----------------
  // Valida e grava o contato (nome, empresa, e-mail, WhatsApp). Devolve { erro } ou os dados normalizados.
  function salvarContato(t, dados) {
    const nome = String(dados.nome || '').trim().slice(0, 120);
    const empresa = String(dados.empresa || '').trim().slice(0, 160);
    const email = String(dados.email || '').trim().toLowerCase();
    const fone = normalizarTelefone(dados.whatsapp);
    if (!nome || !empresa || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fone) return { erro: 'Confira nome, empresa, e-mail e WhatsApp' };
    db.prepare('INSERT INTO contacts (tenant_id, telefone, nome) VALUES (?, ?, ?) ON CONFLICT(tenant_id, telefone) DO UPDATE SET nome = COALESCE(contacts.nome, excluded.nome)').run(t.id, fone, nome);
    const contact = db.prepare('SELECT * FROM contacts WHERE tenant_id = ? AND telefone = ?').get(t.id, fone);
    db.prepare('UPDATE contacts SET email = ? WHERE id = ?').run(email, contact.id); contact.email = email;
    return { nome, empresa, email, fone, contact };
  }

  // Primeira tela preenchida: o contato já vira lead no CRM, mesmo que a pessoa pare no meio.
  async function iniciar(req, res) {
    const t = avantte();
    const { dados = {} } = req.body || {};
    if (!t) return res.status(503).json({ erro: 'Diagnóstico indisponível no momento' });
    if (dados._hp) return res.json({ token: null });
    if (limitar(req.ip)) return res.status(429).json({ erro: 'Muitos diagnósticos seguidos' });
    const c = salvarContato(t, dados);
    if (c.erro) return res.status(400).json({ erro: c.erro });
    const { contact, empresa, email } = c;
    const aberto = db.prepare(`SELECT * FROM diagnostics WHERE contact_id = ? AND origem = 'site' AND status = '${INICIADO}' AND criado_em >= datetime('now','-14 days') ORDER BY id DESC LIMIT 1`).get(contact.id);
    if (aberto) return res.json({ token: aberto.token });
    const token = crypto.randomBytes(16).toString('hex');
    db.prepare(`INSERT INTO diagnostics (tenant_id, contact_id, status, etapa, respostas, valor, token, origem) VALUES (?, ?, '${INICIADO}', 0, ?, ?, ?, 'site')`)
      .run(t.id, contact.id, JSON.stringify({ _empresa: empresa }), t.diagnostico_preco || 297, token);
    db.prepare(`INSERT INTO leads (tenant_id, contact_id, nome, empresa, email, interesse, etapa, resumo, origem, criado_em)
      VALUES (?, ?, ?, ?, ?, 'Diagnóstico empresarial', 'novo', 'Começou o diagnóstico no site', 'site', datetime('now'))
      ON CONFLICT(tenant_id, contact_id) DO UPDATE SET empresa = COALESCE(leads.empresa, excluded.empresa), email = COALESCE(leads.email, excluded.email), atualizado_em = datetime('now')`)
      .run(t.id, contact.id, c.nome, empresa, email);
    const lead = db.prepare('SELECT id FROM leads WHERE tenant_id = ? AND contact_id = ?').get(t.id, contact.id);
    if (lead) logActivity(t.id, lead.id, `Começou o diagnóstico no site (${empresa}). Se não terminar, recebe lembrete em 1 hora com o link para continuar.`, { autor: 'sistema' });
    // Indicação de parceiro (link /p/<codigo>): fica registrada no lead para a comissão.
    const u = dados._utm && typeof dados._utm === 'object' ? dados._utm : {};
    const parceiro = u.utm_medium === 'parceiro' ? String(u.utm_source || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40) : '';
    if (lead && parceiro) {
      logActivity(t.id, lead.id, `Indicado pelo parceiro: ${parceiro} (${String(u.utm_campaign || 'parceiro').replace(/[^\w-]/g, '').slice(0, 30)}).`, { autor: 'sistema' });
      db.prepare("UPDATE leads SET resumo = ? WHERE id = ?").run(`Começou o diagnóstico no site (indicação do parceiro ${parceiro})`, lead.id);
    }
    agendarRetomadaDiag(porToken(token).id, 1, 1);
    res.json({ token });
    eventoMetaBg({ site: 'grupo', evento: 'Lead', eventId: `diag-ini-${token}`, telefone: dados.whatsapp, email, nome: c.nome, ctx: contextoReq(req), dados: { content_name: 'Diagnóstico iniciado' } });
  }

  // Progresso salvo no servidor: permite continuar em outro aparelho pelo link do lembrete.
  function progresso(req, res) {
    const d = porToken(req.params.token);
    if (!d || d.status !== INICIADO) return res.json({ ok: false });
    const resp = (req.body && req.body.respostas) || {};
    let atual = {}; try { atual = JSON.parse(d.respostas || '{}'); } catch {}
    const r = { _empresa: atual._empresa };
    for (const p of PERGUNTAS) { const v = Number(resp[p.id]); if (Number.isInteger(v) && v >= 0 && v < p.opcoes.length) r[p.id] = v; }
    db.prepare('UPDATE diagnostics SET respostas = ?, etapa = ? WHERE id = ?').run(JSON.stringify(r), ordemRespondida(r), d.id);
    res.json({ ok: true });
  }

  // Link do lembrete: restaura as respostas no navegador e abre o questionário onde parou.
  function continuar(req, res) {
    const d = porToken(req.params.token);
    if (!d) return res.redirect(303, '/diagnostico');
    if (d.status !== INICIADO) return res.redirect(303, `/diagnostico/resultado/${d.token}`);
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(d.contact_id);
    let r = {}; try { r = JSON.parse(d.respostas || '{}'); } catch {}
    const empresa = r._empresa || ''; delete r._empresa;
    const st = { dados: { nome: contact?.nome || '', empresa, email: contact?.email || '', whatsapp: contact?.telefone || '', consentimento: 'sim' }, r, i: ordemRespondida(r), token: d.token };
    res.set('cache-control', 'no-store').type('html').send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><script>try{localStorage.setItem('avt_diag_v2',${JSON.stringify(JSON.stringify(st)).replace(/</g, '\\u003c')})}catch(e){}location.replace('/diagnostico?continuar=1')</script>`);
  }

  async function receber(req, res) {
    const t = avantte();
    const { dados = {}, respostas = {}, token: tokenIni } = req.body || {};
    if (!t) return res.status(503).json({ erro: 'Diagnóstico indisponível no momento' });
    if (dados._hp) return res.json({ url: '/' });
    if (limitar(req.ip)) return res.status(429).json({ erro: 'Muitos diagnósticos seguidos' });
    const c = salvarContato(t, dados);
    if (c.erro) return res.status(400).json({ erro: c.erro });
    const { empresa, email, contact } = c;
    const r = {};
    for (const p of PERGUNTAS) {
      if (!visivel(p, r, PERGUNTAS)) continue;
      const v = Number(respostas[p.id]);
      if (!(Number.isInteger(v) && v >= 0 && v < p.opcoes.length)) return res.status(400).json({ erro: 'Responda todas as perguntas' });
      r[p.id] = v;
    }
    r._empresa = empresa;
    const { porArea, geral } = calcNotas(r);
    const ini = tokenIni ? porToken(String(tokenIni)) : null;
    let token;
    if (ini && ini.status === INICIADO && ini.contact_id === contact.id) {
      token = ini.token;
      db.prepare("UPDATE diagnostics SET status = 'aguardando_pagamento', etapa = ?, respostas = ?, nota_geral = ?, notas = ?, valor = ? WHERE id = ?")
        .run(Object.keys(r).length, JSON.stringify(r), geral, JSON.stringify(porArea), t.diagnostico_preco || 297, ini.id);
    } else {
      token = crypto.randomBytes(16).toString('hex');
      db.prepare(`INSERT INTO diagnostics (tenant_id, contact_id, status, etapa, respostas, nota_geral, notas, valor, token, origem)
        VALUES (?, ?, 'aguardando_pagamento', ?, ?, ?, ?, ?, ?, 'site')`).run(t.id, contact.id, Object.keys(r).length, JSON.stringify(r), geral, JSON.stringify(porArea), t.diagnostico_preco || 297, token);
      // Diagnóstico começado em outro aparelho e terminado aqui: o rascunho antigo sai da fila de lembretes.
      db.prepare(`UPDATE diagnostics SET status = 'cancelado' WHERE contact_id = ? AND origem = 'site' AND status = '${INICIADO}'`).run(contact.id);
    }
    const imp = calcImpacto(r, PERGUNTAS);
    const lead = upsertLeadDiagnostico(t, contact, null, 'proposta', { resumo: `Diagnóstico no site: nota ${geral}/100${imp.total ? `, impacto estimado ${reais(imp.total)}/ano` : ''}`, valor: t.diagnostico_preco || 297 });
    db.prepare("UPDATE leads SET origem = 'site', empresa = COALESCE(empresa, ?), email = COALESCE(email, ?) WHERE id = ?").run(empresa, email, lead.id);
    logActivity(t.id, lead.id, `Fez o diagnóstico no site: ${empresa}, nota ${geral}/100${imp.total ? `, impacto estimado ${reais(imp.total)} por ano` : ''}. Resultado grátis enviado por e-mail.`, { autor: 'sistema' });
    res.json({ url: `/diagnostico/resultado/${token}` });
    eventoMetaBg({ site: 'grupo', evento: 'CompleteRegistration', eventId: `diag-fim-${token}`, telefone: dados.whatsapp, email, nome: c.nome, ctx: contextoReq(req), dados: { content_name: 'Diagnóstico concluído' } });
    agendarLembreteDiag(porToken(token).id, 1, 24);
    // Em segundo plano: parecer da IA (vale para a amostra grátis e para o relatório pago) e e-mail do resultado.
    (async () => {
      const d = porToken(token);
      try { const ia = await gerarParecerIA(d); if (ia) db.prepare('UPDATE diagnostics SET relatorio_ia = ? WHERE id = ?').run(JSON.stringify(ia), d.id); }
      catch (e) { console.error('[diagnostico-web] parecer da IA', e.message); }
      await emailResultado(t, contact, porToken(token));
    })().catch((e) => console.error('[diagnostico-web] pós-envio', e.message));
  }

  // ---------------- Resultado grátis ----------------
  function paginaResultado(diag) {
    const d = relatorio(diag);
    const nv = nivel(d.geral);
    const ord = [...d.areas].sort((a, b) => (a.nota ?? 999) - (b.nota ?? 999));
    // Amostra: a área mais fraca entre as que têm impacto estimado (mais convincente); senão, a mais fraca de todas.
    const amostra = ord.find((a) => a.impacto.length && a.nota != null && a.nota < 50) || ord[0];
    const pago = diag.status === 'pago';
    const corpo = `<div class="top"><div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">Diagnóstico de ${esc(d.empresa)}</div><h1>Nota geral: <em>${d.geral} de 100</em></h1>
<p class="lead">${d.impacto.total ? `Estimamos <b style="color:#12D8C4">${reais(d.impacto.total)} por ano</b> em ${d.impacto.itens.length} ${d.impacto.itens.length > 1 ? 'pontos' : 'ponto'} que a empresa pode recuperar. ` : ''}${d.areas.filter((a) => a.nivel === 'critico').length} área(s) em nível crítico. Este resultado também foi enviado para o seu e-mail.</p></div>
<div class="card" style="text-align:center"><div style="width:170px;height:170px;margin:6px auto;border-radius:50%;background:conic-gradient(${COR[nv]} ${d.geral * 3.6}deg,#E6EBF2 0);display:grid;place-items:center"><div style="width:130px;height:130px;border-radius:50%;background:#fff;display:grid;place-items:center"><div><b style="font-size:40px;color:#0E1B2E">${d.geral}</b><div style="font-size:12px;color:#46546B">de 100</div></div></div></div><b style="color:${COR[nv]}">${NIVEL_NOME[nv]}</b></div></div></div>
${d.impacto.itens.length ? `<section class="sec"><h2>Onde a empresa pode estar perdendo resultado</h2><div class="grid">${d.impacto.itens.map((i) => `<div class="card"><div style="font-family:Sora,Inter,sans-serif;font-weight:800;font-size:26px;color:#0A8F82">${reais(i.valor)}<span style="font-size:13px;color:#46546B;font-weight:500"> por ano</span></div><h3>${esc(i.titulo)}</h3><p style="font-size:13px;color:#46546B">${esc(i.conta)}</p></div>`).join('')}</div><p style="font-size:12px;color:#46546B;margin-top:8px">Estimativas conservadoras com base nas faixas que você informou. Não são promessa de resultado.</p></section>` : ''}
<section class="sec"><h2>Nota por área</h2><div class="card">${ord.map((a) => `<div style="display:grid;grid-template-columns:minmax(150px,260px) 1fr 40px;gap:12px;align-items:center;margin:8px 0"><span style="font-size:14px">${esc(a.nome)}</span><span style="height:10px;background:#E6EBF2;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(a.nota ?? 0, 3)}%;background:${COR[a.nivel]}"></i></span><b style="font-size:14px;text-align:right">${a.nota ?? '—'}</b></div>`).join('')}
<p style="font-size:12px;color:#46546B;margin-top:10px">Crítico: abaixo de 40 · Atenção: de 40 a 69 · Bom: 70 ou mais</p></div></section>
${amostra && !pago ? `<section class="sec"><div class="eyebrow">Amostra do relatório · parecer da área mais crítica</div><h2>${esc(amostra.nome)}: nota ${amostra.nota}</h2><div class="card">
<ul style="font-size:13.5px;color:#46546B;padding-left:18px">${amostra.respostas.map((x) => `<li>${esc(x.pergunta)} <b>${esc(x.resposta)}</b></li>`).join('')}</ul>
<p>${esc(amostra.leitura)}</p>${amostra.impacto.map((i) => `<p style="background:#EFFCFA;border-radius:10px;padding:8px 12px"><b>${reais(i.valor)} por ano</b> · ${esc(i.titulo)}</p>`).join('')}
<b>Ações recomendadas</b>${amostra.acoes.map((x, k) => `<div style="border-top:1px solid #EEF1F5;padding:10px 0;${k === 2 ? 'filter:blur(5px);user-select:none' : ''}"><b>${k + 1}. ${esc(x.acao)}</b><div style="font-size:13px;color:#46546B">Prazo: ${esc(x.prazo)} · Responsável: ${esc(x.responsavel)} · Como medir: ${esc(x.indicador)}</div></div>`).join('')}</div></section>` : ''}
<section class="sec" id="relatorio"><div class="split" style="align-items:center"><div style="flex:1 1 420px"><div class="eyebrow">Relatório completo e plano de ação</div>
<h2>${pago ? 'Seu relatório completo está liberado.' : 'Libere o parecer das outras áreas e o plano de ação.'}</h2>
<div class="inclui" style="grid-template-columns:1fr">${[`Parecer da IA para cada uma das ${d.areas.filter((a) => a.nivel !== 'na').length} áreas, com base nas suas respostas`, '3 ações por área, com prazo, responsável e como medir', 'Plano de ação de 90 dias, semana a semana, na ordem certa', 'Indicadores para acompanhar a evolução', 'Relatório na tela e em PDF no seu e-mail', 'Reunião com um consultor para montar a implantação'].map((i) => `<div>${h.OK}<span>${esc(i)}</span></div>`).join('')}</div></div>
<div style="flex:1 1 320px"><div class="card" style="text-align:center">${pago
    ? `<a class="btn" href="/diagnostico/relatorio/${diag.token}">Ver o relatório completo</a><p style="margin-top:12px"><a href="/diagnostico/agendar/${diag.token}">Agendar a reunião do plano de ação →</a></p>`
    : `<p style="color:#46546B;margin-bottom:4px">Relatório completo + plano de ação</p><div style="font-family:Sora,Inter,sans-serif;font-weight:800;font-size:40px;color:#0E1B2E">${brl(diag.valor)}</div>
<p style="font-size:13px;color:#0A8F82;font-weight:600;margin:4px 0">Valor 100% abatido se você contratar a consultoria em até 30 dias.</p><p style="font-size:13px;color:#46546B">Pix, boleto ou cartão. Liberado assim que o pagamento for confirmado.</p>
<form method="post" action="/diagnostico/pagar/${diag.token}"><button class="btn" style="width:100%;margin-top:8px">Liberar meu relatório completo</button></form>`}</div></div></div></section>
<section class="sec"><div class="card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div><b>Quer melhorar essas notas?</b><div style="font-size:14px;color:#46546B">Toda semana, dicas práticas de gestão para empresas como a ${esc(d.empresa)}.</div></div><a class="btn" href="https://www.instagram.com/grupo.avantte/" target="_blank" rel="noopener" onclick="try{fbq&&fbq('trackCustom','SeguirInstagram')}catch(e){}">Siga @grupo.avantte</a></div></section>`;
    return h.pagina({ rota: `/diagnostico/resultado/${diag.token}`, titulo: `Diagnóstico de ${d.empresa} | Grupo Avantte`, descricao: 'Resultado do diagnóstico empresarial.', corpo, noindex: true });
  }

  async function emailResultado(t, contact, diag) {
    if (!contact.email) return;
    const d = montar(diag);
    const ord = [...d.areas].sort((a, b) => (a.nota ?? 999) - (b.nota ?? 999));
    await sendEmail(comoGrupo(t), { to: contact.email, subject: `Diagnóstico de ${d.empresa}: nota ${d.geral}/100${d.impacto.total ? ` e ${reais(d.impacto.total)} por ano a recuperar` : ''}`,
      html: emailHtml(`<p>Olá, ${escH(contact.nome?.split(' ')[0] || '')}!</p><p>A nota geral de <b>${escH(d.empresa)}</b> é <b>${d.geral}/100</b> (${NIVEL_NOME[nivel(d.geral)]}).</p>
${d.impacto.total ? `<p style="background:#0E1B2E;color:#fff;border-radius:10px;padding:12px 16px">Impacto estimado: <b style="color:#12D8C4">${reais(d.impacto.total)} por ano</b><br><span style="font-size:13px;color:#C9D2E0">${d.impacto.itens.map((i) => escH(i.titulo)).join(' · ')}</span></p>` : ''}
<table style="width:100%;border-collapse:collapse;font-size:14px">${ord.map((a) => `<tr><td style="padding:5px 0;border-bottom:1px solid #EEF1F5">${escH(a.nome)}</td><td style="text-align:right;font-weight:700;color:${COR[a.nivel]};border-bottom:1px solid #EEF1F5">${a.nota ?? '—'}</td></tr>`).join('')}</table>
<p style="margin-top:16px">No relatório completo você recebe o parecer de cada área, as ações com prazo e responsável, o plano de 90 dias e os indicadores, em PDF.</p>
<p>${botao(`${GRUPO()}/diagnostico/resultado/${diag.token}`, 'Ver meu resultado')}</p>`),
      text: `Nota geral de ${d.empresa}: ${d.geral}/100. Veja: ${GRUPO()}/diagnostico/resultado/${diag.token}` });
  }

  // ---------------- Pagamento ----------------
  async function pagar(req, res) {
    const d = porToken(req.params.token);
    if (!d) return res.status(404).type('html').send('Diagnóstico não encontrado.');
    if (d.status === 'pago') return res.redirect(303, `/diagnostico/relatorio/${d.token}`);
    if (d.pagamento_url) return res.redirect(303, d.pagamento_url);
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
    try {
      const { ref, url: link } = await criarCobrancaDiagnostico(t, d);
      db.prepare('UPDATE diagnostics SET pagamento_ref = ?, pagamento_url = ? WHERE id = ?').run(ref, link, d.id);
      res.redirect(303, link);
    } catch (e) {
      console.error('[diagnostico-web] cobrança', e.message);
      res.status(502).type('html').send(h.pagina({ rota: '/diagnostico', titulo: 'Pagamento indisponível', descricao: '', noindex: true,
        corpo: `<div class="top"><div class="hero"><div><h1>Não conseguimos abrir o pagamento agora.</h1><p class="lead">Tente de novo em alguns minutos ou fale com a gente em ${esc(h.EMPRESA.email)}.</p><p style="font-size:12px;color:#8A94A6">Código: ${esc(String(e.message || '').replace(/[\w.-]+@[\w.-]+/g, '').slice(0, 160))}</p><a class="btn" href="/diagnostico/resultado/${d.token}">Voltar ao resultado</a></div></div></div>` }));
    }
  }

  // ---------------- Agendamento ----------------
  function paginaAgendar(d, msg = '') {
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
    const marcada = db.prepare("SELECT * FROM appointments WHERE contact_id = ? AND status = 'agendada' AND inicio >= datetime('now','-3 hours') ORDER BY inicio LIMIT 1").get(d.contact_id);
    const horas = marcada ? [] : sugerirHorarios(t, 10);
    const conteudo = marcada
      ? (() => { const l = linksConvite(t, marcada); return `<h1>Reunião marcada para <em>${esc(rotuloHorario(marcada.inicio))}</em>.</h1><p class="lead">Horário de Brasília. Você vai receber um lembrete antes.${t.reuniao_local ? ` Local/link: ${esc(t.reuniao_local)}.` : ''}</p><div class="ctas"><a class="btn" href="${esc(l.google)}" target="_blank" rel="noopener">Salvar no Google Agenda</a><a class="btn-line" href="${esc(l.ics)}">Salvar no iPhone/Outlook</a></div>`; })()
      : `<h1>Agende a reunião do <em>seu plano de ação.</em></h1><p class="lead">Escolha um horário (Brasília). Um consultor da Avantte define com você por onde começar e como implantar cada prioridade. ${esc(textoCredito(d))}</p>
${msg ? `<p style="color:#FF8A80">${esc(msg)}</p>` : ''}${horas.length ? `<form method="post" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-top:16px">${horas.map((x) => `<button class="btn-line" name="horario" value="${esc(x)}" style="justify-content:center">${esc(rotuloHorario(x))}</button>`).join('')}</form>` : '<p>Sem horários livres nos próximos dias. Responda o e-mail do relatório que combinamos um horário.</p>'}`;
    return h.pagina({ rota: `/diagnostico/agendar/${d.token}`, titulo: 'Agendar reunião do plano de ação | Grupo Avantte', descricao: '', noindex: true,
      corpo: `<div class="top"><div class="hero"><div>${conteudo}<p style="margin-top:18px"><a href="/diagnostico/relatorio/${d.token}" style="color:#12D8C4">← Voltar ao relatório</a></p></div></div></div>` });
  }
  async function agendar(req, res) {
    const d = porToken(req.params.token);
    if (!d || d.status !== 'pago') return res.redirect(303, d ? `/diagnostico/resultado/${d.token}` : '/diagnostico');
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(d.contact_id);
    const ini = String(req.body?.horario || '').slice(0, 16);
    if (!horariosLivres(t, 2000, 60).includes(ini)) return res.type('html').send(paginaAgendar(d, 'Esse horário acabou de ser ocupado. Escolha outro.'));
    await agendarReuniao({ tenant: t, contact, conv: null }, { data_hora: ini, assunto: 'Reunião do plano de ação (diagnóstico)' });
    const a = db.prepare("SELECT * FROM appointments WHERE contact_id = ? AND status = 'agendada' AND inicio = ?").get(contact.id, ini);
    if (a && contact.email) {
      const l = linksConvite(t, a);
      sendEmail(comoGrupo(t), { to: contact.email, subject: `Reunião confirmada: ${rotuloHorario(ini)}`, html: emailHtml(`<p>Olá, ${escH(contact.nome?.split(' ')[0] || '')}!</p><p>A reunião do seu plano de ação está marcada para <b>${escH(rotuloHorario(ini))}</b> (horário de Brasília).${t.reuniao_local ? ` Local/link: ${escH(t.reuniao_local)}.` : ''}</p><p>${botao(l.google, 'Salvar no Google Agenda')} &nbsp; <a href="${l.ics}">Salvar no iPhone/Outlook</a></p>`), text: `Reunião marcada para ${rotuloHorario(ini)}.` }).catch(() => {});
    }
    res.redirect(303, `/diagnostico/agendar/${d.token}`);
  }

  // ---------------- Rotas ----------------
  return function rotas(r) {
    r.get('/diagnostico', (_req, res) => res.type('html').set('cache-control', 'public, max-age=600').send(paginaQuestionario()));
    r.post('/diagnostico/iniciar', express.json({ limit: '5kb' }), (req, res) => iniciar(req, res).catch((e) => { console.error('[diagnostico-web] iniciar', e); res.status(500).json({ erro: 'Não conseguimos salvar agora' }); }));
    r.post('/diagnostico/progresso/:token', express.json({ limit: '20kb' }), (req, res) => { try { progresso(req, res); } catch (e) { console.error('[diagnostico-web] progresso', e); res.status(500).json({ ok: false }); } });
    r.get('/diagnostico/continuar/:token', continuar);
    r.post('/diagnostico/enviar', express.json({ limit: '20kb' }), (req, res) => receber(req, res).catch((e) => { console.error('[diagnostico-web]', e); res.status(500).json({ erro: 'Não conseguimos salvar agora' }); }));
    r.get('/diagnostico/resultado/:token', (req, res) => {
      const d = porToken(req.params.token);
      if (!d) return res.status(404).send('Diagnóstico não encontrado.');
      if (!versao2(d)) return res.redirect(303, '/diagnostico');
      res.type('html').set('cache-control', 'no-store').send(paginaResultado(d));
    });
    r.post('/diagnostico/pagar/:token', pagar);
    r.get('/diagnostico/sair/:token', (req, res) => {
      const d = porToken(req.params.token);
      if (d) db.prepare('UPDATE diagnostics SET lembretes_off = 1 WHERE id = ?').run(d.id);
      res.type('html').send(h.pagina({ rota: '/diagnostico/sair', titulo: 'Lembretes cancelados | Grupo Avantte', descricao: '', noindex: true,
        corpo: `<div class="top"><div class="hero"><div><h1>Pronto, você não vai mais receber lembretes.</h1><p class="lead">O seu resultado continua disponível quando quiser.</p>${d ? `<a class="btn" href="/diagnostico/resultado/${d.token}">Ver meu resultado</a>` : ''}</div></div></div>` }));
    });
    r.get('/diagnostico/relatorio/:token.pdf', async (req, res) => {
      const d = porToken(req.params.token);
      if (!d || d.status !== 'pago' || !versao2(d)) return res.status(404).send('Relatório não encontrado.');
      const buf = await pdfRelatorio(d, { credito: textoCredito(d), agendarUrl: `${GRUPO()}/diagnostico/agendar/${d.token}` });
      res.type('application/pdf').set('content-disposition', 'inline; filename="diagnostico-avantte.pdf"').send(buf);
    });
    r.get('/diagnostico/relatorio/:token', (req, res) => {
      const d = porToken(req.params.token);
      if (!d || !versao2(d)) return res.status(404).send('Relatório não encontrado.');
      if (d.status !== 'pago') return res.redirect(303, `/diagnostico/resultado/${d.token}#relatorio`);
      res.set('cache-control', 'no-store').type('html').send(paginaRelatorio(d, { esc: escH, agendar: `/diagnostico/agendar/${d.token}`, pdf: `/diagnostico/relatorio/${d.token}.pdf`, credito: textoCredito(d) }));
    });
    r.get('/diagnostico/agendar/:token', (req, res) => { const d = porToken(req.params.token); if (!d || d.status !== 'pago') return res.redirect(303, d ? `/diagnostico/resultado/${d.token}` : '/diagnostico'); res.type('html').set('cache-control', 'no-store').send(paginaAgendar(d)); });
    r.post('/diagnostico/agendar/:token', express.urlencoded({ extended: false }), (req, res) => agendar(req, res).catch((e) => { console.error('[diagnostico-web] agendar', e); res.redirect(303, `/diagnostico/agendar/${req.params.token}`); }));
  };
}
