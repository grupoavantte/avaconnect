// Diagnóstico empresarial feito dentro do site do Grupo Avantte (nov/2026):
// dados da empresa → perguntas → resultado grátis na tela e por e-mail → pagamento do relatório completo
// → relatório na tela e por e-mail, com o agendamento da reunião de consultoria do plano de ação.
import crypto from 'node:crypto';
import express from 'express';
import { db, logActivity } from '../db.js';
import { AREAS, CONTEXTO, BIBLIOTECA, calcularNotas, nivel, NIVEL_NOME, upsertLeadDiagnostico } from '../diagnostico.js';
import { criarCobrancaDiagnostico, PAY_MODE } from '../payments.js';
import { paginaRelatorio } from '../report.js';
import { sendEmail } from '../email.js';
import { normalizarTelefone } from '../canais.js';
import { sugerirHorarios, horariosLivres, agendarReuniao, rotuloHorario } from '../vendas.js';
import { linksConvite } from '../agenda.js';

// E-mails do diagnóstico saem com o nome do grupo.
const comoGrupo = (t) => ({ ...t, email_remetente_nome: 'Grupo Avantte' });

// O diagnóstico do site guarda a origem para o e-mail e o relatório apontarem para o site do grupo.
if (!db.prepare('PRAGMA table_info(diagnostics)').all().some((c) => c.name === 'origem')) db.exec('ALTER TABLE diagnostics ADD COLUMN origem TEXT');

const avantte = () => db.prepare("SELECT * FROM tenants WHERE nome LIKE 'Avantte%' COLLATE NOCASE ORDER BY id LIMIT 1").get();
const porToken = (t) => db.prepare("SELECT * FROM diagnostics WHERE token = ? AND origem = 'site'").get(String(t || ''));
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const COR = { critico: '#C0392B', atencao: '#D68910', bom: '#0A8F82' };
const tentativas = new Map();
const limitar = (ip) => { const a = (tentativas.get(ip) || []).filter((t) => Date.now() - t < 3600e3); a.push(Date.now()); tentativas.set(ip, a); return a.length > 6; };

/** h = helpers do site: { pagina, esc, faqHtml, foto, BASE, EMPRESA } */
export function criarDiagnosticoWeb(h) {
  const { esc } = h;
  const url = (p) => `${h.BASE()}${p}`;

  // ---------------- Página com o questionário ----------------
  function paginaQuestionario() {
    const sel = (c) => `<label>${esc(c.texto)}<select name="${c.id}" required><option value="">Selecione</option>${c.opcoes.map((o, i) => `<option value="${i}">${esc(o)}</option>`).join('')}</select></label>`;
    const perguntas = AREAS.map((a) => ({ id: a.id, area: a.nome, texto: a.texto, opcoes: a.opcoes }));
    const faq = [['O que é avaliado?', `${AREAS.length} áreas da gestão: ${AREAS.map((a) => a.nome.toLowerCase()).join(', ')}.`],
      ['Quanto custa?', 'O diagnóstico é gratuito: você vê na hora a nota geral, a nota de cada área e o mapa de riscos e oportunidades. O relatório completo com o plano de ação é opcional, e o valor aparece no final, antes de qualquer pagamento.'],
      ['Meus dados ficam protegidos?', 'Sim. As respostas são usadas só para montar o seu diagnóstico, conforme a LGPD e a nossa política de privacidade.']];
    const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Diagnóstico empresarial</div><h1>Descubra onde a sua empresa <em>está travando.</em></h1>
<p class="lead">Responda ${AREAS.length} perguntas sobre a gestão da sua empresa e veja na hora a nota geral, a nota de cada área, os riscos e as maiores oportunidades. Grátis, em cerca de 5 minutos.</p>
<div class="tags">${AREAS.map((a) => `<a style="pointer-events:none">${esc(a.nome)}</a>`).join('')}</div></div>
<div><form class="form" id="dg" novalidate>
<div class="dg-passo" data-passo="dados"><h3>Sobre a sua empresa</h3>
<label>Seu nome<input name="nome" autocomplete="name" required maxlength="120"></label>
<label>Empresa<input name="empresa" autocomplete="organization" required maxlength="160"></label>
<label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="160" placeholder="voce@empresa.com.br"></label>
<label>WhatsApp<input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="(11) 99999-9999"></label>
${CONTEXTO.map(sel).join('')}
<label class="ok"><input type="checkbox" name="consentimento" value="sim" checked><span>Autorizo o uso das respostas para o diagnóstico e o envio do resultado por e-mail, conforme a <a href="https://avaconnect.com.br/privacidade">política de privacidade</a>.</span></label>
<input class="hp" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<p class="dg-erro" aria-live="polite"></p><button class="btn" type="button" data-ir="1">Começar as perguntas</button></div>
<div class="dg-passo" data-passo="perguntas" hidden><div class="dg-topo"><button type="button" class="dg-voltar" aria-label="Voltar">←</button><span class="dg-cont"></span></div>
<div class="dg-barra"><i></i></div><div class="eyebrow dg-area"></div><h3 class="dg-texto"></h3><div class="dg-opcoes"></div></div>
<div class="dg-passo" data-passo="enviando" hidden><h3>Calculando o seu diagnóstico…</h3><p>Só um instante.</p></div>
</form></div></div></div>
<section class="sec"><h2>Como funciona</h2><div class="grid">
<div class="card"><div class="num">01</div><h3>Responda</h3><p>Os dados da empresa e ${AREAS.length} perguntas objetivas, uma de cada vez.</p></div>
<div class="card"><div class="num">02</div><h3>Veja o resultado</h3><p>Nota geral, nota de cada área, riscos e oportunidades na tela e no seu e-mail. Grátis.</p></div>
<div class="card dark"><div class="num">03</div><h3>Plano de ação</h3><p>Se quiser, libere o relatório completo com as melhorias de cada área, o plano de 90 dias e a reunião de consultoria.</p></div></div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${h.faqHtml(faq)}</section>
<style>.dg-topo{display:flex;align-items:center;gap:12px;font-size:13px;color:#46546B}.dg-voltar{border:1px solid #D5DBE5;background:#fff;border-radius:8px;width:34px;height:30px;cursor:pointer}
.dg-barra{height:6px;background:#E6EBF2;border-radius:99px;margin:10px 0 14px;overflow:hidden}.dg-barra i{display:block;height:100%;background:#12D8C4;transition:width .25s}
.dg-opcoes{display:grid;gap:8px;margin-top:10px}.dg-opcoes button{text-align:left;border:1.5px solid #D5DBE5;background:#fff;border-radius:12px;padding:12px 14px;font:inherit;font-size:14.5px;cursor:pointer;color:#0E1B2E}
.dg-opcoes button:hover,.dg-opcoes button.sel{border-color:#12D8C4;background:#EFFCFA}.dg-erro{color:#B3261E;font-size:13px;min-height:1em;margin:0}.form select{font:inherit;font-size:14.5px;padding:8px 11px;border:1px solid #D5DBE5;border-radius:8px;background:#fff}</style>
<script>(()=>{const P=${JSON.stringify(perguntas)};const f=document.getElementById('dg');const r={};let i=0;
const passo=(n)=>f.querySelectorAll('.dg-passo').forEach(e=>e.hidden=e.dataset.passo!==n);
const erro=(t)=>f.querySelector('.dg-erro').textContent=t||'';
function mostrar(){const p=P[i];f.querySelector('.dg-cont').textContent='Pergunta '+(i+1)+' de '+P.length;f.querySelector('.dg-barra i').style.width=(i/P.length*100)+'%';
f.querySelector('.dg-area').textContent=p.area;f.querySelector('.dg-texto').textContent=p.texto;const o=f.querySelector('.dg-opcoes');o.innerHTML='';
p.opcoes.forEach((t,k)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(r[p.id]===k)b.className='sel';b.onclick=()=>{r[p.id]=k;if(i<P.length-1){i++;mostrar();}else enviar();};o.appendChild(b);});
f.scrollIntoView({behavior:'smooth',block:'start'});}
f.querySelector('[data-ir]').onclick=()=>{const d=new FormData(f);for(const c of ['nome','empresa','email','whatsapp',${CONTEXTO.map((c) => `'${c.id}'`).join(',')}]){if(!String(d.get(c)||'').trim()){erro('Preencha todos os campos para continuar.');return;}}
if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(d.get('email'))){erro('Confira o e-mail.');return;}if(String(d.get('whatsapp')).replace(/\\D/g,'').length<10){erro('Confira o WhatsApp com DDD.');return;}
erro('');passo('perguntas');mostrar();try{fbq&&fbq('track','InitiateCheckout',{content_name:'Diagnóstico'})}catch(e){}};
f.querySelector('.dg-voltar').onclick=()=>{if(i>0){i--;mostrar();}else passo('dados');};
async function enviar(){passo('enviando');const d=Object.fromEntries(new FormData(f));
try{const x=await fetch('/diagnostico/enviar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dados:d,respostas:r})});const j=await x.json();
if(!x.ok)throw new Error(j.erro||'Falha');try{fbq&&fbq('track','Lead',{content_name:'Diagnóstico'})}catch(e){}location.href=j.url;}
catch(e){passo('dados');erro(e.message+'. Tente de novo.');}}})();</script>`;
    return h.pagina({ rota: '/diagnostico', titulo: 'Diagnóstico empresarial grátis | Grupo Avantte',
      descricao: `Responda ${AREAS.length} perguntas e veja na hora a nota da sua empresa, a nota de cada área, os riscos e as oportunidades. Grátis.`,
      corpo, produto: 'Avantte Consultoria' });
  }

  // ---------------- Recebe as respostas ----------------
  async function receber(req, res) {
    const t = avantte();
    const { dados = {}, respostas = {} } = req.body || {};
    if (!t) return res.status(503).json({ erro: 'Diagnóstico indisponível no momento' });
    if (dados._hp) return res.json({ url: '/' });
    if (limitar(req.ip)) return res.status(429).json({ erro: 'Muitos diagnósticos seguidos' });
    const nome = String(dados.nome || '').trim().slice(0, 120);
    const empresa = String(dados.empresa || '').trim().slice(0, 160);
    const email = String(dados.email || '').trim().toLowerCase();
    const fone = normalizarTelefone(dados.whatsapp);
    if (!nome || !empresa || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fone) return res.status(400).json({ erro: 'Confira nome, empresa, e-mail e WhatsApp' });
    const resp = {};
    for (const c of CONTEXTO) { const v = Number(dados[c.id]); if (!(v >= 0 && v < c.opcoes.length)) return res.status(400).json({ erro: 'Responda os dados da empresa' }); resp[c.id] = v; }
    for (const a of AREAS) { const v = Number(respostas[a.id]); if (!(v >= 0 && v < a.opcoes.length)) return res.status(400).json({ erro: 'Responda todas as perguntas' }); resp[a.id] = v; }
    resp._empresa = empresa;

    db.prepare('INSERT INTO contacts (tenant_id, telefone, nome) VALUES (?, ?, ?) ON CONFLICT(tenant_id, telefone) DO UPDATE SET nome = COALESCE(contacts.nome, excluded.nome)').run(t.id, fone, nome);
    const contact = db.prepare('SELECT * FROM contacts WHERE tenant_id = ? AND telefone = ?').get(t.id, fone);
    db.prepare('UPDATE contacts SET email = ? WHERE id = ?').run(email, contact.id); contact.email = email;
    const { notas, geral } = calcularNotas(resp);
    const token = crypto.randomBytes(16).toString('hex');
    db.prepare(`INSERT INTO diagnostics (tenant_id, contact_id, status, etapa, respostas, nota_geral, notas, valor, token, origem)
      VALUES (?, ?, 'aguardando_pagamento', ?, ?, ?, ?, ?, ?, 'site')`).run(t.id, contact.id, CONTEXTO.length + AREAS.length, JSON.stringify(resp), geral, JSON.stringify(notas), t.diagnostico_preco || 297, token);
    const lead = upsertLeadDiagnostico(t, contact, null, 'proposta', { resumo: `Diagnóstico no site: nota ${geral}/100`, valor: t.diagnostico_preco || 297 });
    db.prepare("UPDATE leads SET origem = 'site', empresa = COALESCE(empresa, ?), email = COALESCE(email, ?) WHERE id = ?").run(empresa, email, lead.id);
    logActivity(t.id, lead.id, `Fez o diagnóstico no site: ${empresa}, nota ${geral}/100. Resultado grátis enviado por e-mail.`, { autor: 'sistema' });
    res.json({ url: `/diagnostico/resultado/${token}` });
    const d = porToken(token);
    emailResultado(t, contact, d).catch((e) => console.error('[diagnostico-web] e-mail do resultado', e.message));
  }

  // ---------------- Resultado grátis ----------------
  function resumo(d) {
    const notas = JSON.parse(d.notas || '{}');
    const areas = AREAS.map((a) => ({ ...a, nota: notas[a.id] ?? 0, nivel: nivel(notas[a.id] ?? 0) })).sort((x, y) => x.nota - y.nota);
    const ops = areas.slice(0, 3);
    return { areas, ops, melhorias: ops.reduce((n, a) => n + (BIBLIOTECA[a.id]?.melhorias?.length || 0), 0), empresa: JSON.parse(d.respostas || '{}')._empresa || '' };
  }
  function paginaResultado(d) {
    const { areas, ops, melhorias, empresa } = resumo(d);
    const nv = nivel(d.nota_geral);
    const grupo = (n, titulo, sub) => { const l = areas.filter((a) => a.nivel === n); return l.length ? `<div class="card"><h3 style="color:${COR[n]}">${titulo}</h3><p style="font-size:13px;color:#46546B;margin-bottom:6px">${sub}</p>${l.map((a) => `<p style="margin:4px 0"><b>${a.nota}</b> · ${esc(a.nome)}</p>`).join('')}</div>` : ''; };
    const pago = d.status === 'pago';
    const corpo = `<div class="top"><div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">Diagnóstico de ${esc(empresa)}</div><h1>Nota geral: <em>${d.nota_geral} de 100</em></h1>
<p class="lead">Situação ${NIVEL_NOME[nv].toLowerCase()}. ${areas.filter((a) => a.nivel === 'critico').length} área(s) em nível crítico e ${areas.filter((a) => a.nivel === 'atencao').length} em atenção. Este resultado também foi enviado para o seu e-mail.</p></div>
<div class="card" style="text-align:center"><div style="width:170px;height:170px;margin:6px auto;border-radius:50%;background:conic-gradient(${COR[nv]} ${d.nota_geral * 3.6}deg,#E6EBF2 0);display:grid;place-items:center"><div style="width:130px;height:130px;border-radius:50%;background:#fff;display:grid;place-items:center"><div><b style="font-size:40px;color:#0E1B2E">${d.nota_geral}</b><div style="font-size:12px;color:#46546B">de 100</div></div></div></div><b style="color:${COR[nv]}">${NIVEL_NOME[nv]}</b></div></div></div>
<section class="sec"><h2>Nota por área</h2><div class="card">${areas.map((a) => `<div style="display:grid;grid-template-columns:minmax(150px,260px) 1fr 40px;gap:12px;align-items:center;margin:8px 0"><span style="font-size:14px">${esc(a.nome)}</span><span style="height:10px;background:#E6EBF2;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(a.nota, 3)}%;background:${COR[a.nivel]}"></i></span><b style="font-size:14px;text-align:right">${a.nota}</b></div>`).join('')}
<p style="font-size:12px;color:#46546B;margin-top:10px">Crítico: abaixo de 40 · Atenção: de 40 a 69 · Bom: 70 ou mais</p></div></section>
<section class="sec"><div class="grid">${grupo('critico', 'Riscos', 'Onde a empresa já pode estar perdendo resultado')}${grupo('atencao', 'Pontos de atenção', 'Funcionam, mas sem rotina ou controle')}${grupo('bom', 'Pontos fortes', 'Bases para crescer')}</div></section>
<section class="sec"><h2>Maiores oportunidades</h2><div class="grid">${ops.map((a) => `<div class="card"><h3>${esc(a.nome)}</h3><p>${100 - a.nota} pontos para ganhar</p><p style="color:#8A94A6;font-size:13px">🔒 Causas, melhorias e ordem de execução no relatório completo</p></div>`).join('')}</div></section>
<section class="sec" id="relatorio"><div class="split" style="align-items:center"><div style="flex:1 1 420px"><div class="eyebrow">Relatório completo e plano de ação</div>
<h2>${pago ? 'Seu relatório completo está liberado.' : `Encontramos ${melhorias} melhorias nas suas áreas prioritárias.`}</h2>
<div class="inclui" style="grid-template-columns:1fr">${['A situação e a causa de cada risco, área por área', 'As melhorias recomendadas para cada uma das ' + AREAS.length + ' áreas', 'Plano de ação de 90 dias, com a ordem certa de execução', 'Análise personalizada para o seu segmento e porte', 'Reunião de consultoria para montar a implantação do plano'].map((i) => `<div>${h.OK}<span>${esc(i)}</span></div>`).join('')}</div></div>
<div style="flex:1 1 320px"><div class="card" style="text-align:center">${pago
    ? `<a class="btn" href="/diagnostico/relatorio/${d.token}">Ver o relatório completo</a><p style="margin-top:12px"><a href="/diagnostico/agendar/${d.token}">Agendar a reunião de consultoria →</a></p>`
    : `<p style="color:#46546B;margin-bottom:4px">Relatório completo + plano de ação</p><div style="font-family:Sora,Inter,sans-serif;font-weight:800;font-size:40px;color:#0E1B2E">${brl(d.valor)}</div><p style="font-size:13px;color:#46546B">Pix, boleto ou cartão. Liberado na hora após a confirmação.</p>
<form method="post" action="/diagnostico/pagar/${d.token}"><button class="btn" style="width:100%;margin-top:8px">Liberar meu relatório</button></form>`}</div></div></div></section>`;
    return h.pagina({ rota: `/diagnostico/resultado/${d.token}`, titulo: `Diagnóstico de ${empresa || 'sua empresa'} | Grupo Avantte`, descricao: 'Resultado do diagnóstico empresarial.', corpo, noindex: true });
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

  // ---------------- Agendamento da reunião de consultoria ----------------
  function paginaAgendar(d, msg = '') {
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
    const marcada = db.prepare("SELECT * FROM appointments WHERE contact_id = ? AND status = 'agendada' AND inicio >= datetime('now','-3 hours') ORDER BY inicio LIMIT 1").get(d.contact_id);
    const horas = marcada ? [] : sugerirHorarios(t, 10);
    const conteudo = marcada
      ? (() => { const l = linksConvite(t, marcada); return `<h1>Reunião marcada para <em>${esc(rotuloHorario(marcada.inicio))}</em>.</h1><p class="lead">Horário de Brasília. Você vai receber um lembrete antes.${t.reuniao_local ? ` Local/link: ${esc(t.reuniao_local)}.` : ''}</p><div class="ctas"><a class="btn" href="${esc(l.google)}" target="_blank" rel="noopener">Salvar no Google Agenda</a><a class="btn-line" href="${esc(l.ics)}">Salvar no iPhone/Outlook</a></div>`; })()
      : `<h1>Agende a reunião do <em>seu plano de ação.</em></h1><p class="lead">Escolha um horário (Brasília). Na reunião, um consultor da Avantte monta com você a implantação das prioridades do diagnóstico.</p>
${msg ? `<p style="color:#B3261E">${esc(msg)}</p>` : ''}${horas.length ? `<form method="post" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-top:16px">${horas.map((x) => `<button class="btn-line" name="horario" value="${esc(x)}" style="justify-content:center">${esc(rotuloHorario(x))}</button>`).join('')}</form>` : `<p>Sem horários livres nos próximos dias. Responda o e-mail do relatório que combinamos um horário.</p>`}`;
    return h.pagina({ rota: `/diagnostico/agendar/${d.token}`, titulo: 'Agendar reunião de consultoria | Grupo Avantte', descricao: '', noindex: true,
      corpo: `<div class="top"><div class="hero"><div>${conteudo}<p style="margin-top:18px"><a href="/diagnostico/relatorio/${d.token}" style="color:#12D8C4">← Voltar ao relatório</a></p></div></div></div>` });
  }
  async function agendar(req, res) {
    const d = porToken(req.params.token);
    if (!d || d.status !== 'pago') return res.redirect(303, d ? `/diagnostico/resultado/${d.token}` : '/diagnostico');
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(d.contact_id);
    const ini = String(req.body?.horario || '').slice(0, 16);
    if (!horariosLivres(t, 2000, 60).includes(ini)) return res.type('html').send(paginaAgendar(d, 'Esse horário acabou de ser ocupado. Escolha outro.'));
    await agendarReuniao({ tenant: t, contact, conv: null }, { data_hora: ini, assunto: 'Consultoria do plano de ação (diagnóstico)' });
    const a = db.prepare("SELECT * FROM appointments WHERE contact_id = ? AND status = 'agendada' AND inicio = ?").get(contact.id, ini);
    if (a && contact.email) {
      const l = linksConvite(t, a);
      sendEmail(comoGrupo(t), { to: contact.email, subject: `Reunião confirmada: ${rotuloHorario(ini)}`, html: emailHtml(`<p>Olá, ${esc(contact.nome?.split(' ')[0] || '')}!</p><p>Sua reunião de consultoria do plano de ação está marcada para <b>${esc(rotuloHorario(ini))}</b> (horário de Brasília).${t.reuniao_local ? ` Local/link: ${esc(t.reuniao_local)}.` : ''}</p><p>${botao(l.google, 'Salvar no Google Agenda')} &nbsp; <a href="${l.ics}">Salvar no iPhone/Outlook</a></p>`), text: `Reunião marcada para ${rotuloHorario(ini)}.` }).catch(() => {});
    }
    res.redirect(303, `/diagnostico/agendar/${d.token}`);
  }

  // ---------------- E-mails ----------------
  const botao = (href, txt) => `<a href="${href}" style="display:inline-block;background:#12D8C4;color:#0E1B2E;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none">${txt}</a>`;
  const emailHtml = (miolo) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d2433;max-width:600px">
<div style="background:#0E1B2E;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-weight:700">Grupo Avantte · Diagnóstico empresarial</div>
<div style="border:1px solid #E6EBF2;border-top:0;padding:22px;border-radius:0 0 12px 12px">${miolo}</div>
<p style="font-size:12px;color:#8A94A6">${esc(h.EMPRESA.legal)} · ${esc(h.EMPRESA.email)}</p></div>`;
  async function emailResultado(t, contact, d) {
    if (!contact.email) return;
    const { areas, ops, empresa } = resumo(d);
    await sendEmail(comoGrupo(t), { to: contact.email, subject: `Diagnóstico de ${empresa}: nota ${d.nota_geral}/100`,
      html: emailHtml(`<p>Olá, ${esc(contact.nome?.split(' ')[0] || '')}!</p><p>A nota geral de <b>${esc(empresa)}</b> é <b>${d.nota_geral}/100</b> (${NIVEL_NOME[nivel(d.nota_geral)]}).</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">${areas.map((a) => `<tr><td style="padding:5px 0;border-bottom:1px solid #EEF1F5">${esc(a.nome)}</td><td style="text-align:right;font-weight:700;color:${COR[a.nivel]};border-bottom:1px solid #EEF1F5">${a.nota}</td></tr>`).join('')}</table>
<p style="margin-top:16px"><b>Maiores oportunidades:</b> ${ops.map((a) => esc(a.nome)).join(', ')}.</p>
<p>O relatório completo traz a causa de cada risco, as melhorias de cada área, o plano de ação de 90 dias e a reunião de consultoria.</p><p>${botao(url(`/diagnostico/resultado/${d.token}`), 'Ver meu resultado e o relatório completo')}</p>`),
      text: `Nota geral de ${empresa}: ${d.nota_geral}/100. Veja: ${url(`/diagnostico/resultado/${d.token}`)}` });
  }

  // ---------------- Rotas ----------------
  return function rotas(r) {
    r.get('/diagnostico', (_req, res) => res.type('html').set('cache-control', 'public, max-age=600').send(paginaQuestionario()));
    r.post('/diagnostico/enviar', express.json({ limit: '20kb' }), (req, res) => receber(req, res).catch((e) => { console.error('[diagnostico-web]', e); res.status(500).json({ erro: 'Não conseguimos salvar agora' }); }));
    r.get('/diagnostico/resultado/:token', (req, res) => { const d = porToken(req.params.token); if (!d) return res.status(404).send('Diagnóstico não encontrado.'); res.type('html').set('cache-control', 'no-store').send(paginaResultado(d)); });
    r.post('/diagnostico/pagar/:token', pagar);
    r.get('/diagnostico/relatorio/:token', (req, res) => {
      const d = porToken(req.params.token);
      if (!d) return res.status(404).send('Relatório não encontrado.');
      if (d.status !== 'pago') return res.redirect(303, `/diagnostico/resultado/${d.token}#relatorio`);
      const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(d.tenant_id);
      const c = db.prepare('SELECT * FROM contacts WHERE id = ?').get(d.contact_id);
      res.set('cache-control', 'no-store').send(paginaRelatorio(d, t, c, { agendar: `/diagnostico/agendar/${d.token}`, empresa: resumo(d).empresa }));
    });
    r.get('/diagnostico/agendar/:token', (req, res) => { const d = porToken(req.params.token); if (!d || d.status !== 'pago') return res.redirect(303, d ? `/diagnostico/resultado/${d.token}` : '/diagnostico'); res.type('html').set('cache-control', 'no-store').send(paginaAgendar(d)); });
    r.post('/diagnostico/agendar/:token', express.urlencoded({ extended: false }), (req, res) => agendar(req, res).catch((e) => { console.error('[diagnostico-web] agendar', e); res.redirect(303, `/diagnostico/agendar/${req.params.token}`); }));
  };
}

/** E-mail do relatório liberado (chamado na confirmação do pagamento de diagnósticos feitos no site). */
export async function emailRelatorioLiberado(tenant, contact, diag) {
  if (!contact?.email) return;
  const base = (process.env.GRUPO_URL || 'https://grupoavantte.com.br').replace(/\/$/, '');
  const empresa = JSON.parse(diag.respostas || '{}')._empresa || 'sua empresa';
  const b = (href, txt) => `<a href="${href}" style="display:inline-block;background:#12D8C4;color:#0E1B2E;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none">${txt}</a>`;
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  await sendEmail(comoGrupo(tenant), { to: contact.email, subject: `Relatório completo e plano de ação — ${empresa}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d2433;max-width:600px">
<div style="background:#0E1B2E;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-weight:700">Grupo Avantte · Diagnóstico empresarial</div>
<div style="border:1px solid #E6EBF2;border-top:0;padding:22px;border-radius:0 0 12px 12px">
<p>Olá, ${e(contact.nome?.split(' ')[0] || '')}!</p><p>Pagamento confirmado. O relatório completo de <b>${e(empresa)}</b> está liberado, com a situação de cada área, as melhorias recomendadas e o plano de ação de 90 dias.</p>
<p>${b(`${base}/diagnostico/relatorio/${diag.token}`, 'Abrir o relatório completo')}</p>
<hr style="border:0;border-top:1px solid #E6EBF2;margin:20px 0">
<p><b>Próximo passo: a reunião do plano de ação.</b><br>Um consultor da Avantte monta com você a implantação das prioridades do diagnóstico. Escolha o melhor horário:</p>
<p>${b(`${base}/diagnostico/agendar/${diag.token}`, 'Agendar minha reunião de consultoria')}</p>
<p style="font-size:13px;color:#46546B">Para salvar o relatório em PDF, abra o link e use a opção Imprimir do navegador.</p></div></div>`,
    text: `Relatório liberado: ${base}/diagnostico/relatorio/${diag.token}\nAgende a reunião: ${base}/diagnostico/agendar/${diag.token}` });
}
