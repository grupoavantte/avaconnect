import crypto from 'node:crypto';
// Site do Grupo Avantte (grupoavantte.com.br), servido pelo mesmo sistema do AVA Connect.
// O domínio decide qual site responde: pedidos para os hosts de GRUPO_HOSTS caem aqui.
// Captação: todo formulário cria o lead no CRM da Avantte dentro do AVA (mesma rota /f/TOKEN do AVA Talk),
// a AVA chama no WhatsApp (quando o modelo aprovado está ligado) e a equipe recebe o aviso por e-mail.
// SEO: título e descrição únicos, canonical, Open Graph, dados estruturados, sitemap, robots e llms.txt.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { CSS } from './css.js';
import { SETORES } from './setores.js';
import { DESAFIOS } from './desafios.js';
import { REGIOES } from './regioes.js';
import { SOLUCOES } from './solucoes.js';
import { PERGUNTAS } from './perguntas.js';
import { PRODUTOS_AVA, FRENTES, REDIRECIONA } from './servicos.js';
import { tokenFormAvantte, tokenChatAvantte } from '../canais.js';
import { pixelHead } from '../pixel.js';
import { verificacao, tagGoogle, pixelGrupo } from '../rastreio.js';
import { criarDiagnosticoWeb } from './diagnostico-web.js';

const HOSTS = () => (process.env.GRUPO_HOSTS || 'grupoavantte.com.br,www.grupoavantte.com.br').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const BASE = () => (process.env.GRUPO_URL || 'https://grupoavantte.com.br').replace(/\/$/, '');
const AVA = 'https://avaconnect.com.br';
const ATUALIZADO = new Date().toISOString().slice(0, 10);
// Versão do CSS pelo conteúdo: muda a cada alteração de estilo e o navegador não fica com o antigo em cache.
const CSS_V = crypto.createHash('sha1').update(CSS).digest('hex').slice(0, 10);
const EMPRESA = { legal: 'AVANTTE ASSESSORIA EMPRESARIAL LTDA', cnpj: '62.699.610/0001-82', email: 'contato@grupoavantte.com.br',
  rua: 'Av. Brigadeiro Faria Lima, 1811, sala 1119', bairro: 'Jardim Paulistano', cidade: 'São Paulo', uf: 'SP', cep: '01452-001' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;

// Famílias de landing pages: rota, nome do índice e conteúdo.
export const FAMILIAS = [
  { id: 'solucoes', titulo: 'Soluções', h1: 'Soluções AVA', desc: 'AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto: a IA do Grupo Avantte atendendo, vendendo, cobrando e organizando a sua empresa.', itens: PRODUTOS_AVA },
  { id: 'setores', titulo: 'Setores', h1: 'Consultoria e IA por setor', desc: 'Como a consultoria e a tecnologia AVA ajudam cada tipo de empresa.', itens: SETORES },
  { id: 'desafios', titulo: 'Desafios', h1: 'Desafios que resolvemos', desc: 'Os problemas mais comuns de quem dirige uma PME e como resolver cada um.', itens: DESAFIOS },
  { id: 'perguntas', titulo: 'Perguntas', h1: 'Perguntas de quem dirige uma empresa', desc: 'Respostas diretas para as dúvidas mais comuns sobre atendimento, vendas, crédito, cobrança, equipe e uso de IA em pequenas e médias empresas.', itens: PERGUNTAS },
  { id: 'guias', titulo: 'Guias', h1: 'Guias e comparativos', desc: 'Comparativos e guias para decidir com clareza como usar IA e tecnologia na sua empresa.', itens: SOLUCOES },
  { id: 'regioes', titulo: 'Regiões', h1: 'Onde atendemos', desc: 'Atendimento online em todo o Brasil, com reuniões presenciais agendadas quando a implantação pede.', itens: REGIOES },
];

const PRODUTOS = {
  talk: { nome: 'AVA Talk', cor: '#0A8F82', txt: 'Atende, qualifica, vende pelo AvaShop, agenda e faz o pós-venda', href: '/solucoes/ava-talk',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F6FFF"/><stop offset="1" stop-color="#12D8C4"/></linearGradient></defs><path d="M22 10h56a14 14 0 0 1 14 14v40a14 14 0 0 1-14 14H46L26 94V78h-4A14 14 0 0 1 8 64V24a14 14 0 0 1 14-14z" fill="url(#gT)"/><path d="M33 64L50 28L67 64" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M42 52h16" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>' },
  manager: { nome: 'AVA Manager', cor: '#1F5FD6', txt: 'ERP com agentes de IA em todos os departamentos', href: '/solucoes/ava-manager',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F6FFF"/><stop offset="1" stop-color="#7FB2FF"/></linearGradient></defs><rect x="10" y="46" width="22" height="44" rx="7" fill="url(#gM)"/><rect x="39" y="10" width="22" height="80" rx="7" fill="url(#gM)"/><rect x="68" y="32" width="22" height="58" rx="7" fill="url(#gM)"/></svg>' },
  cred: { nome: 'AVA Cred', cor: '#0A7D5C', txt: 'Análise de crédito e cobrança com IA, no software ou com assessoria', href: '/solucoes/ava-cred',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E9F7A"/><stop offset="1" stop-color="#12D8C4"/></linearGradient></defs><rect x="8" y="20" width="84" height="60" rx="14" fill="url(#gC)"/><rect x="8" y="34" width="84" height="10" fill="#0B6E57" opacity=".45"/><path d="M30 62l10 9 20-20" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="76" cy="66" r="6" fill="#FFFFFF"/></svg>' },
  growth: { nome: 'AVA Growth', cor: '#D9531E', txt: 'Marketing operado por IA: peças, redes, sites e campanhas medidos até a venda', href: '/solucoes/ava-growth',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF6B3D"/><stop offset="1" stop-color="#FFC24B"/></linearGradient></defs><rect x="8" y="8" width="84" height="84" rx="22" fill="url(#gG)"/><path d="M24 70L42 50L55 61L76 34" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 32h17v17" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  ponto: { nome: 'AVA Ponto', cor: '#6C4DFF', txt: 'Registro de ponto por reconhecimento facial com IA', href: '/solucoes/ava-ponto',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6C4DFF"/><stop offset="1" stop-color="#12D8C4"/></linearGradient></defs><circle cx="50" cy="50" r="38" stroke="url(#gP)" stroke-width="10" fill="none"/><circle cx="50" cy="24" r="5" fill="url(#gP)"/><path d="M31 70L50 44L69 70" stroke="url(#gP)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>' },
  consultoria: { nome: 'Avantte Consultoria', cor: '#0E1B2E', txt: 'Gestão, processos e implantação de tecnologia e IA na operação', href: '/consultoria',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#0E1B2E"/><path d="M38 28 L62 50 L38 72" stroke="#FFFFFF" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="72" r="7" fill="#12D8C4"/></svg>' },
};
const OK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A8F82" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#B3261E" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>';
const LOGO = '<svg width="32" height="32" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="24" fill="#12D8C4"/><path d="M38 28 L62 50 L38 72" stroke="#0E1B2E" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="72" r="7" fill="#0E1B2E"/></svg>';

const ORG = () => ({ '@type': 'Organization', '@id': `${BASE()}/#org`, name: 'Grupo Avantte', legalName: EMPRESA.legal, url: BASE(), email: EMPRESA.email,
  logo: `${BASE()}/g/logo.png`, taxID: EMPRESA.cnpj,
  address: { '@type': 'PostalAddress', streetAddress: EMPRESA.rua, addressLocality: EMPRESA.cidade, addressRegion: EMPRESA.uf, postalCode: EMPRESA.cep, addressCountry: 'BR' },
  sameAs: ['https://www.instagram.com/grupo.avantte/', AVA],
  subOrganization: { '@type': 'Organization', name: 'AVA Connect', url: AVA, description: 'Divisão de tecnologia do Grupo Avantte' } });

// ---------- layout ----------
function pagina({ rota, titulo, descricao, corpo, schema = [], noindex = false, produto = '' }) {
  const url = `${BASE()}${rota === '/' ? '/' : rota}`;
  const chat = tokenChatAvantte();
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo.length > 65 ? titulo.replace(/ \| Grupo Avantte$/, '') : titulo)}</title><meta name="description" content="${esc(descricao)}"><link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Grupo Avantte">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descricao)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${BASE()}/g/og.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0E1B2E">
${verificacao('grupo')}
<link rel="icon" href="/g/favicon.ico" sizes="any"><link rel="icon" type="image/png" href="/g/favicon-32.png"><link rel="apple-touch-icon" href="/g/apple-touch-icon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/g/site.css?v=${CSS_V}">
${ld({ '@graph': [ORG(), { '@type': 'WebSite', '@id': `${BASE()}/#site`, url: BASE(), name: 'Grupo Avantte', inLanguage: 'pt-BR', publisher: { '@id': `${BASE()}/#org` } }, ...schema] })}
${noindex ? '' : pixelHead(produto, pixelGrupo())}
${tagGoogle('grupo')}
</head><body>
<header class="top"><nav class="nav" aria-label="Principal"><a class="logo" href="/">${LOGO}<span>avantte</span></a>
<div class="links"><a href="/solucoes">Soluções</a><a href="/consultoria">Consultoria</a><a href="/ava-connect">AVA Connect</a><a href="/setores">Setores</a><a href="/sobre">Sobre</a><a class="btn" href="/diagnostico">Fazer diagnóstico</a></div></nav></header>
${corpo}
${rodape()}
${chat ? `<script src="/w/${chat}.js" async></script>` : ''}
${FORM_JS}
</body></html>`;
}

function rodape() {
  const col = (f, n = 99) => `<div class="fold"><h4 role="button" tabindex="0" aria-expanded="false" onclick="var p=this.parentNode;p.classList.toggle('aberto');this.setAttribute('aria-expanded',p.classList.contains('aberto'))">${f.titulo}</h4>${f.itens.slice(0, n).map((i) => `<a href="/${f.id}/${i.slug}">${esc(i.nome)}</a>`).join('')}<a href="/${f.id}"><b>Ver todos</b></a></div>`;
  return `<footer><div class="fcols">
<div><h4>Grupo Avantte</h4><a href="/consultoria">Avantte Consultoria</a><a href="/ava-connect">AVA Connect</a><a href="/diagnostico">Diagnóstico</a><a href="/parceiros/contadores">Parceria para contadores</a><a href="/sobre">Sobre</a><a href="/contato">Contato</a><a href="/privacidade">Privacidade</a></div>
${FAMILIAS.map((f) => col(f, 5)).join('')}</div>
<div class="legal"><span>${EMPRESA.legal} · CNPJ ${EMPRESA.cnpj}<br>${EMPRESA.rua} · ${EMPRESA.bairro} · ${EMPRESA.cidade}, ${EMPRESA.uf}</span><span><a href="mailto:${EMPRESA.email}" style="color:#C9D2E0">${EMPRESA.email}</a> · <a href="https://www.instagram.com/grupo.avantte/" style="color:#C9D2E0">Instagram</a></span></div></footer>`;
}

// ---------- formulário de lead ----------
function formulario({ origem, titulo = 'Fale com um especialista', botao = 'Quero conversar', mensagem = '', extra = '' }) {
  const tk = tokenFormAvantte();
  const acao = tk ? `/f/${tk}` : `mailto:${EMPRESA.email}`;
  return `<form class="form js-lead" method="post" action="${acao}" data-origem="${esc(origem)}">
<h3>${esc(titulo)}</h3>
<label>Seu nome<input name="nome" autocomplete="name" required maxlength="120"></label>
<label>WhatsApp<input name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" required placeholder="(11) 99999-9999" maxlength="20"></label>
<label>Empresa<input name="empresa" autocomplete="organization" maxlength="160"></label>
${extra}
<label>Qual é o seu principal desafio? (opcional)<textarea rows="2" name="mensagem" maxlength="1000">${esc(mensagem)}</textarea></label>
<label class="ok"><input type="checkbox" name="consentimento" value="sim" required><span>Autorizo o contato pelo WhatsApp e por e-mail, conforme a <a href="/privacidade">política de privacidade</a>.</span></label>
<input class="hp" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<input type="hidden" name="origem" value="${esc(origem)}"><input type="hidden" name="_next" value="${BASE()}/obrigado">
<input type="hidden" name="utm_source"><input type="hidden" name="utm_medium"><input type="hidden" name="utm_campaign"><input type="hidden" name="utm_content"><input type="hidden" name="gclid"><input type="hidden" name="fbclid">
<button class="btn" type="submit">${esc(botao)}</button><div class="msg" role="status" aria-live="polite"></div>
</form>`;
}
// Guarda UTMs da primeira visita, envia por fetch (com fallback para envio normal) e dispara o Lead no pixel.
const FORM_JS = `<script>
(function(){var q=new URLSearchParams(location.search),K=['utm_source','utm_medium','utm_campaign','utm_content','gclid','fbclid'],s={};
try{s=JSON.parse(localStorage.getItem('avt_utm')||'{}')}catch(e){}
K.forEach(function(k){if(q.get(k))s[k]=q.get(k)});try{localStorage.setItem('avt_utm',JSON.stringify(s))}catch(e){}
document.querySelectorAll('form.js-lead').forEach(function(f){K.forEach(function(k){if(f.elements[k]&&s[k])f.elements[k].value=s[k]});
if(f.getAttribute('action').indexOf('/f/')!==0)return;
f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('.msg'),b=f.querySelector('button[type=submit]');
var d={};new FormData(f).forEach(function(v,k){d[k]=v});d.pagina=location.href;var eid='lead-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);d._eid=eid;
if(String(d.whatsapp||'').replace(/\\D/g,'').length<10){m.className='msg erro';m.textContent='Confira o WhatsApp com DDD.';return;}
b.disabled=true;m.className='msg';m.textContent='Enviando...';
fetch(f.getAttribute('action'),{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(d)})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.erro||'erro');return j})})
.then(function(){if(window.avtLead)avtLead(f.dataset.origem,eid);setTimeout(function(){location.href='/obrigado'},300)})
.catch(function(err){b.disabled=false;m.className='msg erro';m.textContent=err.message&&err.message!=='erro'?err.message:'Não conseguimos enviar agora. Tente de novo ou escreva para ${EMPRESA.email}.'})})});})();
</script>`;

// ---------- blocos ----------
const cards = (lista) => `<div class="grid">${lista.map(([t, d], i) => `<div class="card${i === lista.length - 1 && lista.length === 3 ? ' dark' : ''}"><div class="num">0${i + 1}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div>`;
const produtos = (ids) => `<div class="grid">${ids.map((id) => { const p = PRODUTOS[id]; return `<a class="prod" href="${p.href}">${p.svg}<div><b style="color:${p.cor}">${p.nome}</b><span>${p.txt}</span></div></a>`; }).join('')}</div>`;
const faqHtml = (faq) => faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
const faqLd = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const crumbLd = (lista) => ({ '@type': 'BreadcrumbList', itemListElement: lista.map(([n, r], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${BASE()}${r}` })) });
const cta = (t = 'Descubra em 8 minutos onde a sua empresa está perdendo resultado.') => `<div class="cta"><h2>${esc(t)}</h2><a class="btn" href="/diagnostico">Fazer o diagnóstico</a></div>`;

// ---------- landing ----------
function landing(fam, item) {
  const rota = `/${fam.id}/${item.slug}`;
  const irmaos = fam.itens.filter((i) => i.slug !== item.slug).slice(0, 6);
  const outros = FAMILIAS.filter((f) => f.id !== fam.id).map((f) => f.itens[(item.slug.length + f.itens.length) % f.itens.length]);
  const outrosLinks = FAMILIAS.filter((f) => f.id !== fam.id).map((f, i) => `<a href="/${f.id}/${outros[i].slug}">${esc(outros[i].nome)}</a>`).join('');
  const descricao = item.sub.length > 155 ? `${item.sub.slice(0, 152).replace(/\s+\S*$/, '')}…` : item.sub;
  const corpo = `<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/${fam.id}">${fam.titulo}</a> › ${esc(item.nome)}</div>
<div class="hero"><div><div class="eyebrow">${esc(fam.titulo)} · Grupo Avantte</div><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.sub)}</p>
<div class="ctas"><a class="btn" href="#contato">Falar com um especialista</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div>
<div id="contato">${formulario({ origem: `${fam.id}/${item.slug}`, titulo: 'Conte o seu caso', mensagem: '' })}</div></div></div>
${fotoBand(`${fam.id}-${item.slug}`, `${item.nome}: empresário com a operação organizada`)}
<section class="sec"><h2>Isso acontece na sua empresa?</h2><div class="grid">${item.dores.map((d) => `<div class="dor">${CHECK}<span>${esc(d)}</span></div>`).join('')}</div></section>
<section class="sec"><h2>Como o Grupo Avantte resolve</h2>${cards(item.passos)}</section>
<section class="sec"><h2>O que entra em ação</h2>${produtos(item.p)}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(item.faq)}</section>
<section class="sec"><h2 style="font-size:24px">Veja também</h2><div class="tags">${irmaos.map((i) => `<a href="/${fam.id}/${i.slug}">${esc(i.nome)}</a>`).join('')}${outrosLinks}</div></section>
${cta()}`;
  const schema = [crumbLd([['Início', '/'], [fam.titulo, `/${fam.id}`], [item.nome, rota]]), faqLd(item.faq),
    { '@type': 'Service', name: item.h1, description: item.sub, provider: { '@id': `${BASE()}/#org` }, areaServed: item.cidade ? { '@type': 'City', name: item.cidade } : { '@type': 'Country', name: 'Brasil' }, url: `${BASE()}${rota}` }];
  const prod = item.p.includes('talk') ? 'AVA Talk' : item.p[0] === 'manager' ? 'AVA Manager' : item.p[0] === 'ponto' ? 'AVA Ponto' : 'Avantte Consultoria';
  return pagina({ rota, titulo: item.t, descricao, corpo, schema, produto: prod });
}


// ---------- pergunta e resposta ----------
// A resposta direta vem logo abaixo do título (o trecho que o Google e os assistentes de IA citam).
function perguntaPage(fam, item) {
  const rota = `/${fam.id}/${item.slug}`;
  const irmaos = fam.itens.filter((i) => i.slug !== item.slug).slice(0, 6);
  const guias = SOLUCOES.filter((g) => g.p.some((x) => item.p.includes(x))).slice(0, 3);
  const descricao = item.resp.length > 155 ? `${item.resp.slice(0, 152).replace(/\s+\S*$/, '')}…` : item.resp;
  const corpo = `<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/${fam.id}">${fam.titulo}</a> › ${esc(item.nome)}</div>
<div class="hero"><div><div class="eyebrow">Pergunta e resposta · Grupo Avantte</div><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.resp)}</p>
<div class="ctas"><a class="btn" href="#contato">Falar com um especialista</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div>
<div id="contato">${formulario({ origem: `${fam.id}/${item.slug}`, titulo: 'Conte o seu caso', mensagem: '' })}</div></div></div>
<section class="sec" style="max-width:860px">${item.blocos.map(([t, d]) => `<h2 style="font-size:24px">${esc(t)}</h2><p>${esc(d)}</p>`).join('')}</section>
<section class="sec"><h2>O que entra em ação</h2>${produtos(item.p)}</section>
<section class="sec" style="max-width:860px"><h2>Outras dúvidas sobre o tema</h2>${faqHtml(item.faq)}</section>
<section class="sec"><h2 style="font-size:24px">Veja também</h2><div class="tags">${irmaos.map((i) => `<a href="/${fam.id}/${i.slug}">${esc(i.nome)}</a>`).join('')}${guias.map((g) => `<a href="/guias/${g.slug}">${esc(g.nome)}</a>`).join('')}</div></section>
${cta()}`;
  const schema = [crumbLd([['Início', '/'], [fam.titulo, `/${fam.id}`], [item.nome, rota]]), faqLd([[item.h1, item.resp], ...item.faq]),
    { '@type': 'Article', headline: item.h1, description: item.resp, author: { '@id': `${BASE()}/#org` }, publisher: { '@id': `${BASE()}/#org` }, mainEntityOfPage: `${BASE()}${rota}`, inLanguage: 'pt-BR', dateModified: ATUALIZADO }];
  const prod = item.p.includes('talk') ? 'AVA Talk' : item.p[0] === 'manager' ? 'AVA Manager' : item.p[0] === 'ponto' ? 'AVA Ponto' : item.p[0] === 'cred' ? 'AVA Cred' : 'Avantte Consultoria';
  return pagina({ rota, titulo: item.t, descricao, corpo, schema, produto: prod });
}

function indice(fam) {
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Grupo Avantte</div><h1>${esc(fam.h1)}</h1><p class="lead">${esc(fam.desc)}</p></div></div></div>
<section class="sec"><div class="grid">${fam.itens.map((i) => `<a class="card" href="/${fam.id}/${i.slug}" style="text-decoration:none;color:#0E1B2E">${fam.id === 'solucoes' ? logoProd(i.logo, 48) : ''}<h3>${esc(i.nome)}</h3><p>${esc(i.h1)}</p></a>`).join('')}</div></section>${cta()}`;
  return pagina({ rota: `/${fam.id}`, titulo: `${fam.h1} | Grupo Avantte`, descricao: fam.desc, corpo,
    schema: [crumbLd([['Início', '/'], [fam.titulo, `/${fam.id}`]]), { '@type': 'ItemList', itemListElement: fam.itens.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: `${BASE()}/${fam.id}/${i.slug}`, name: i.nome })) }] });
}


// ---------- página de serviço ----------
const CALC_JS = `<script>
(function(){var f=document.querySelector('.calc');if(!f)return;var out=f.querySelector('.calc-out'),t=f.dataset.tipo;
var brl=function(v){return v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0})};
var n=function(k){var e=f.querySelector('[name='+k+']');var v=parseFloat(String(e&&e.value||'').replace(/\\./g,'').replace(',','.'));return isFinite(v)&&v>0?v:0};
function calc(){var r='',m='';
if(t==='cobranca'){var a=n('atraso'),d=n('devedores');if(a){r='<b>'+brl(a)+'</b> parados'+(d?' com <b>'+d+'</b> clientes':'')+'. Na assessoria do AVA Cred, você paga um percentual só sobre o que voltar para o caixa.';m='Tenho '+brl(a)+' em atraso'+(d?' com '+d+' clientes':'')+' e quero o AVA Cred.'}}
if(t==='talk'){var c=n('contatos'),o=n('fora');if(c&&o){var q=Math.round(c*Math.min(o,100)/100);r='Cerca de <b>'+q.toLocaleString('pt-BR')+'</b> contatos por mês chegam quando não há ninguém para responder. Com o AVA Talk, todos são atendidos na hora.';m='Recebo cerca de '+c+' contatos por mês no WhatsApp, '+o+'% fora do horário. Quero o AVA Talk.'}}
if(t==='captacao'){var b=n('verba'),k=n('clientes');if(b){r=k?'Cada cliente novo custa hoje cerca de <b>'+brl(b/k)+'</b> em anúncios.':'Sem clientes medidos, não dá para saber quanto custa cada um. É o primeiro ponto que resolvemos.';m='Invisto '+brl(b)+' por mês em anúncios'+(k?' e recebo cerca de '+k+' clientes novos':'')+'. Quero o AVA Growth.'}}
out.innerHTML=r||'Preencha os campos para ver o resultado.';var ta=document.querySelector('#contato textarea[name=mensagem]');if(ta&&m)ta.value=m}
f.addEventListener('input',calc);calc()})();
</script>`;

const logoProd = (id, t = 48) => PRODUTOS[id].svg.replace('width="42" height="42"', `width="${t}" height="${t}" class="sv-ico"`);

function produtoPage(item) {
  const rota = `/solucoes/${item.slug}`;
  const descricao = item.sub.length > 155 ? `${item.sub.slice(0, 152).replace(/\s+\S*$/, '')}…` : item.sub;
  const outros = PRODUTOS_AVA.filter((s) => s.slug !== item.slug);
  const calc = item.calc ? `<div class="calc" data-tipo="${item.calc.tipo}"><h3>${esc(item.calc.titulo)}</h3>${item.calc.campos.map(([k, l]) => `<label>${esc(l)}<input name="${k}" inputmode="decimal" autocomplete="off"></label>`).join('')}<p class="calc-out" aria-live="polite">Preencha os campos para ver o resultado.</p><a class="btn" href="#contato">${esc(item.botao)}</a></div>` : '';
  const corpo = `<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/solucoes">Soluções</a> › ${esc(item.nome)}</div>
<div class="hero"><div>${logoProd(item.logo, 48)}<div class="eyebrow">Solução AVA · ${esc(item.venda)}</div><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.sub)}</p>
<div class="selo">${OK}<span>${esc(item.selo)}</span></div>
<div class="ctas"><a class="btn" href="#contato">${esc(item.botao)}</a>${calc ? '<a class="btn-line" href="#calc">Fazer a conta</a>' : item.externo ? `<a class="btn-line" href="${item.externo}">Ver planos</a>` : ''}</div></div>
${foto(item.foto, `${item.nome}: empresário acompanhando a operação`, { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><h2>Isso acontece na sua empresa?</h2><div class="grid">${item.dores.map((d) => `<div class="dor">${CHECK}<span>${esc(d)}</span></div>`).join('')}</div></section>
<section class="sec"><h2>Como funciona</h2>${cards(item.passos)}</section>
<section class="sec"><div class="duo">${item.versoes ? `<div><h2>Formatos</h2><div class="grid" style="grid-template-columns:1fr">${item.versoes.map(([t, d]) => `<div class="card"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></div>` : ''}<div><h2>O que está incluído</h2><div class="inclui" style="grid-template-columns:1fr">${item.incluso.map((i) => `<div>${OK}<span>${esc(i)}</span></div>`).join('')}</div></div></div></section>
<section class="sec" id="contato"><div class="eyebrow">Próximo passo</div><h2>${calc ? 'Faça a conta e fale com a gente.' : `${esc(item.botao)}.`}</h2><div class="duo" id="calc">${calc}<div>${formulario({ origem: `solucoes/${item.slug}`, titulo: item.botao, botao: item.botao })}${item.externo ? `<p style="font-size:14px;margin:10px 4px 0"><a href="${item.externo}"><b>Ver planos e contratar pelo site da AVA Connect →</b></a></p>` : ''}</div></div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(item.faq)}</section>
<section class="sec"><h2>Outras soluções AVA</h2>${produtos(outros.map((o) => o.logo))}</section>${calc ? CALC_JS : ''}`;
  const schema = [crumbLd([['Início', '/'], ['Soluções', '/solucoes'], [item.nome, rota]]), faqLd(item.faq),
    { '@type': 'Service', name: item.nome, description: item.sub, provider: { '@id': `${BASE()}/#org` }, areaServed: { '@type': 'Country', name: 'Brasil' }, url: `${BASE()}${rota}` }];
  return pagina({ rota, titulo: item.t, descricao, corpo, schema, produto: item.nome });
}

// As três frentes (vender, receber, equipe) com os serviços de cada uma.
const frentesHtml = () => `<div class="frentes">${FRENTES.map((f) => `<div class="frente">${foto(f.foto, `${f.nome}: empresário com consultor da Avantte`, { cls: 'foto foto-card' })}<h3>${esc(f.nome)}</h3><p>${esc(f.txt)}</p>${f.selo ? `<div class="selo selo-claro">${OK}<span>${esc(f.selo)}</span></div>` : ''}<div class="frente-links">${f.itens.map(([n, h]) => `<a href="${h}">${esc(n)} <span aria-hidden="true">→</span></a>`).join('')}</div></div>`).join('')}</div>`;

const ciclo = () => `<div class="ciclo" role="img" aria-label="Atrair, atender e vender, aprovar o prazo e receber"><div><b>Atrair</b><span>AVA Growth</span></div><i aria-hidden="true">→</i><div><b>Atender e vender</b><span>AVA Talk</span></div><i aria-hidden="true">→</i><div><b>Aprovar o prazo</b><span>AVA Cred</span></div><i aria-hidden="true">→</i><div><b>Receber</b><span>AVA Cred</span></div></div><p class="ciclo-base">Na base: AVA Manager e AVA Ponto organizam os números e a equipe que fazem tudo isso acontecer.</p>`;

const LEAD_IA = 'Você usa o software ou a Avantte opera com a IA por você: nos dois casos, quem faz o trabalho é a AVA.';
function indiceProdutos() {
  const fam = FAMILIAS.find((f) => f.id === 'solucoes');
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Soluções AVA</div><h1>Mais clientes, menos inadimplência, <em>caixa saudável.</em></h1><p class="lead">Cinco soluções com a mesma inteligência artificial: atrair, atender, vender, aprovar o crédito, cobrar e organizar a gestão. ${LEAD_IA}</p><div class="ctas"><a class="btn" href="#todos">Ver as soluções</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div></div></div>
<section class="sec"><div class="eyebrow">O caminho do resultado</div><h2>Do primeiro anúncio ao pagamento recebido.</h2>${ciclo()}</section>
<section class="sec" id="frentes"><div class="eyebrow">Três frentes</div><h2>Escolha por onde começar.</h2>${frentesHtml()}</section>
<section class="sec" id="todos"><h2>Todas as soluções</h2><div class="grid">${PRODUTOS_AVA.map((sv) => `<a class="card card-cta" href="/solucoes/${sv.slug}" style="text-decoration:none;color:#0E1B2E">${logoProd(sv.logo)}<h3>${esc(sv.nome)}</h3><p>${esc(sv.cardTxt)}</p><b>${esc(sv.botao)} →</b></a>`).join('')}</div></section>${cta()}`;
  return pagina({ rota: '/solucoes', titulo: 'Soluções AVA com IA: atendimento, crédito e gestão | Grupo Avantte', descricao: fam.desc, corpo,
    schema: [crumbLd([['Início', '/'], ['Soluções', '/solucoes']]), { '@type': 'ItemList', itemListElement: PRODUTOS_AVA.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: `${BASE()}/solucoes/${i.slug}`, name: i.nome })) }] });
}

// ---------- fotos ----------
// Fotos ilustrativas em public/grupo-fotos/<nome>.webp (com .jpg de reserva). Só aparecem se o arquivo existir.
const FOTOS_DIR = path.resolve('public/grupo-fotos');
const temFoto = (nome) => fs.existsSync(path.join(FOTOS_DIR, `${nome}.webp`)) || fs.existsSync(path.join(FOTOS_DIR, `${nome}.jpg`));
const fotoSrc = (nome) => (fs.existsSync(path.join(FOTOS_DIR, `${nome}.webp`)) ? `/g/f/${nome}.webp` : `/g/f/${nome}.jpg`);
function foto(nome, alt, { cls = 'foto', eager = false } = {}) {
  if (!temFoto(nome)) return '';
  return `<figure class="${cls}"><img src="${fotoSrc(nome)}" alt="${esc(alt)}" width="1376" height="768" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></figure>`;
}
const fotoBand = (nome, alt, extra = '') => { const f = foto(nome, alt, { eager: true }); return f ? `<div class="foto-band${extra}">${f}</div>` : ''; };

// ---------- páginas principais ----------
const HOME_FAQ = [['Vocês vendem software ou consultoria?', 'Vendemos transformação da gestão. A consultoria define o que precisa mudar e implanta; a tecnologia, nossa ou a que a empresa já usa, é a ferramenta para a mudança acontecer e se manter.'],
  ['O diagnóstico é gratuito?', 'Sim. A nota geral, a nota de cada área e o mapa de riscos e oportunidades saem na hora, sem custo. O detalhamento de cada ponto é opcional.'],
  ['Preciso trocar meus sistemas?', 'Não. Trabalhamos com os sistemas que a empresa já usa e só sugerimos uma solução AVA quando ela resolve melhor o problema.'],
  ['Atendem empresas de todo o Brasil?', 'Sim. O atendimento é online para todo o país, com reuniões presenciais agendadas quando o projeto pede.']];

const ANTES_DEPOIS = [
  ['Vendas', 'As vendas dependem do dono e de quem está no balcão.', 'Um processo comercial que atende, acompanha e fecha todos os dias.'],
  ['Crédito e cobrança', 'Prazo liberado no feeling e atraso descoberto tarde.', 'Regra clara para dar prazo e cobrança em dia, sem desgaste.'],
  ['Caixa e números', 'O resultado só aparece no fim do mês, quando já não dá para corrigir.', 'Indicadores acompanhados toda semana e decisões tomadas com dados.'],
  ['Equipe e rotina', 'Todo mundo apagando incêndio, e o dono no meio.', 'Papéis definidos, rotina organizada e o dono livre para crescer o negócio.']];

const METODO = [
  ['Diagnóstico', 'Uma consultoria prévia feita pela IA: em cerca de 8 minutos você vê a nota da empresa, de cada área e quanto está deixando de ganhar por ano. Grátis.'],
  ['Plano', 'Definimos com você o que muda primeiro, as metas e como cada resultado vai ser medido.'],
  ['Implantação', 'Entramos na operação: processos, pessoas e ferramentas, incluindo IA onde ela faz sentido, até a mudança funcionar no dia a dia.'],
  ['Acompanhamento', 'Indicadores acompanhados todo mês e ajustes até o resultado aparecer e se manter.']];

const faixaContador = () => `<section class="sec"><div class="card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div><b>É contador?</b><div style="font-size:14px;color:#46546B">Ofereça o diagnóstico de gestão aos seus clientes e seja remunerado pelos contratos que vierem das suas indicações.</div></div><a class="btn" href="/parceiros/contadores">Conhecer a parceria</a></div></section>`;
function home() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Grupo Avantte · Gestão que transforma</div>
<h1>Transformamos a sua empresa para ela crescer <em>sem depender só de você.</em></h1>
<p class="lead">Organizamos a gestão, as vendas, o crédito e o caixa, e colocamos tudo para funcionar na operação. A inteligência artificial é uma das ferramentas que usamos: a transformação vem do método.</p>
<div class="ctas"><a class="btn" href="/diagnostico">Fazer o diagnóstico grátis</a><a class="btn-line" href="#metodo">Como transformamos</a></div><p class="note">Em cerca de 8 minutos: a nota da sua empresa, os riscos e as oportunidades</p></div>
${foto('home-consultoria', 'Empresário e consultor da Avantte revisando os indicadores da empresa', { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><div class="eyebrow">O que muda na sua empresa</div><h2>De empresa que depende do dono para empresa que funciona com método.</h2>
<div class="grid">${ANTES_DEPOIS.map(([t, a, d]) => `<div class="card"><h3>${esc(t)}</h3><p style="color:#8A94A6"><b>Antes:</b> ${esc(a)}</p><p style="margin-top:8px"><b style="color:#077468">Depois:</b> ${esc(d)}</p></div>`).join('')}</div></section>
<section class="sec" id="metodo"><div class="eyebrow">Como transformamos</div><h2>Um método em quatro etapas, do diagnóstico ao resultado.</h2>
<div class="grid">${METODO.map(([t, d], i) => `<div class="card${i === 3 ? ' dark' : ''}"><div class="num">0${i + 1}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></section>
<section class="sec" id="frentes"><div class="eyebrow">Onde atuamos</div><h2>Três frentes para a empresa vender, receber e crescer.</h2>${frentesHtml()}</section>
<section class="sec"><div class="eyebrow">A tecnologia a serviço do método</div><h2>A IA é a ferramenta. O resultado é a empresa funcionando.</h2>
<p style="color:#46546B;font-size:16px;max-width:760px;margin:-4px 0 18px">Para cada mudança usamos a ferramenta certa: os sistemas que a sua empresa já tem ou as soluções AVA, desenvolvidas pela nossa divisão de tecnologia para fazer o trabalho repetitivo e manter o método rodando.</p>
${produtos(['talk', 'cred', 'manager', 'growth', 'ponto'])}</section>
<section class="sec" id="divisoes"><div class="eyebrow">Um grupo, duas divisões</div><h2>Quem pensa a gestão e quem constrói a tecnologia, trabalhando juntos.</h2>
<div class="split"><a class="big card" href="/consultoria" style="color:#0E1B2E">${PRODUTOS.consultoria.svg}<h3>Avantte Consultoria e Assessoria</h3><p>Diagnóstico, plano e implantação: organizamos gestão, vendas, finanças e processos e acompanhamos até o resultado aparecer.</p><b style="color:#077468">Conhecer a consultoria →</b></a>
<a class="big dark" href="/ava-connect" style="color:#fff">${PRODUTOS.talk.svg}<h3>AVA Connect</h3><p>A divisão de tecnologia do grupo. Desenvolve a AVA e as soluções que fazem o trabalho repetitivo da operação.</p><b style="color:#12D8C4">Conhecer a AVA Connect →</b></a></div></section>
<section class="sec"><h2 style="font-size:24px">Perguntas de quem dirige uma empresa</h2><div class="tags">${PERGUNTAS.map((q) => `<a href="/perguntas/${q.slug}">${esc(q.h1)}</a>`).join('')}</div></section>
${faixaContador()}
<section class="sec" id="contato"><div class="duo"><div><div class="eyebrow">Fale com a gente</div><h2>Conte onde a sua empresa trava. A gente mostra o caminho.</h2>${faqHtml(HOME_FAQ)}</div>${formulario({ origem: 'home' })}</div></section>${cta('Comece pelo diagnóstico: descubra em 8 minutos onde a sua empresa trava.')}`;
  return pagina({ rota: '/', titulo: 'Grupo Avantte | Transformação de empresas com gestão e método',
    descricao: 'O Grupo Avantte transforma empresas: organiza gestão, vendas, crédito e caixa e implanta na operação, usando a inteligência artificial como ferramenta. Diagnóstico grátis.', corpo, schema: [faqLd(HOME_FAQ)] });
}

function consultoria() {
  const servicos = [['Gestão e processos', 'Vendas, finanças, rotinas e indicadores com dono e meta.'], ['Implantação de IA', 'Atendimento, vendas e rotinas internas rodando com IA, do desenho ao ar.'], ['Integração de sistemas', 'ERP, CRM, WhatsApp e pagamentos conversando entre si.'], ['Treinamento da equipe', 'Pessoas preparadas para trabalhar junto com a IA no dia a dia.'], ['Precificação e margem', 'Custo real, formação de preço e regras de desconto.'], ['Processo comercial', 'Funil, cadência de contato, metas e rotina de vendas.']];
  const faq = [['Como é cobrada a consultoria?', 'Depois do diagnóstico apresentamos o escopo e o investimento; o acompanhamento é mensal.'], ['Vocês atendem fora de São Paulo?', 'Sim, online para todo o Brasil.'], ['Preciso usar as soluções AVA?', 'Não. Recomendamos a AVA quando ela é a melhor opção para o seu caso.']];
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Avantte Consultoria e Assessoria</div><h1>Gestão organizada e <em>tecnologia funcionando na operação.</em></h1>
<p class="lead">Assessoria para a empresa que cresceu mais rápido que os processos: organizamos gestão, vendas e finanças, definimos o que automatizar, implantamos tecnologia e IA e treinamos a equipe.</p>
<div class="ctas"><a class="btn" href="/diagnostico">Começar pelo diagnóstico</a></div></div><div>${formulario({ origem: 'consultoria', titulo: 'Fale com um consultor' })}</div></div></div>
${fotoBand('consultoria', 'Consultor explicando um processo para a equipe de uma empresa')}
<section class="sec"><h2>O que fazemos</h2><div class="grid">${servicos.map(([t, d]) => `<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></section>
<section class="sec"><h2>Soluções AVA que a consultoria implanta</h2><div class="grid">${PRODUTOS_AVA.map((sv) => `<a class="card" href="/solucoes/${sv.slug}" style="text-decoration:none;color:#0E1B2E">${logoProd(sv.logo)}<h3>${esc(sv.nome)}</h3><p>${esc(sv.cardTxt)}</p></a>`).join('')}</div></section>
<section class="sec"><h2>Como trabalhamos</h2>${cards([['Diagnóstico', 'A AVA avalia 10 dimensões; o relatório mostra o que corrigir primeiro.'], ['Plano de ação', 'Prioridades, responsáveis e indicadores, com acompanhamento mensal.'], ['Implantação', 'Processos ajustados e tecnologia funcionando na rotina.']])}</section>
<section class="sec"><h2 style="font-size:24px">Desafios que resolvemos</h2><div class="tags">${DESAFIOS.map((d) => `<a href="/desafios/${d.slug}">${esc(d.nome)}</a>`).join('')}</div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(faq)}</section>${cta()}`;
  return pagina({ rota: '/consultoria', titulo: 'Consultoria e assessoria empresarial para PMEs | Grupo Avantte', descricao: 'Organizamos gestão, vendas, finanças e processos e implantamos tecnologia e IA na operação de pequenas e médias empresas.',
    corpo, schema: [faqLd(faq), crumbLd([['Início', '/'], ['Consultoria', '/consultoria']]), { '@type': 'Service', name: 'Consultoria e assessoria empresarial', provider: { '@id': `${BASE()}/#org` }, areaServed: { '@type': 'Country', name: 'Brasil' } }], produto: 'Avantte Consultoria' });
}

function avaConnect() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">AVA Connect · Divisão de tecnologia</div><h1>Inteligência artificial que <em>trabalha pela sua empresa.</em></h1>
<p class="lead">A AVA Connect desenvolve a AVA, nossa IA própria, e as soluções que colocam essa inteligência para atrair, atender, vender, analisar o crédito, cobrar, gerenciar e controlar o ponto 24 horas.</p>
<div class="ctas"><a class="btn" href="${AVA}">Ir para o site da AVA Connect</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div>${foto('ava-connect', 'Empresário analisando um painel de gestão com especialista de tecnologia', { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><h2>Soluções</h2>${produtos(['talk', 'cred', 'manager', 'growth', 'ponto'])}</section>
<section class="sec"><h2>Um cérebro só, em vez de dez sistemas que não conversam.</h2><div class="grid">
<div class="card"><h3>Dados unificados</h3><p>Clientes, vendas, estoque e equipe no mesmo lugar.</p></div><div class="card"><h3>Agentes de IA</h3><p>Cada departamento com um agente que executa, não só sugere.</p></div>
<div class="card"><h3>Integrações</h3><p>WhatsApp oficial, gateways de pagamento e envio.</p></div><div class="card"><h3>Feita no Brasil</h3><p>Pix, LGPD e o jeito brasileiro de vender.</p></div></div></section>
<section class="sec"><h2 style="font-size:24px">Guias e comparativos</h2><div class="tags">${SOLUCOES.map((s) => `<a href="/guias/${s.slug}">${esc(s.nome)}</a>`).join('')}</div></section>${cta()}`;
  return pagina({ rota: '/ava-connect', titulo: 'AVA Connect: divisão de tecnologia e IA do Grupo Avantte', descricao: 'AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto: inteligência artificial própria que atende, vende, cobra, gerencia e controla o ponto 24 horas.',
    corpo, schema: [crumbLd([['Início', '/'], ['AVA Connect', '/ava-connect']])], produto: 'AVA Talk' });
}


function sobre() {
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Sobre o grupo</div><h1>Um grupo que une quem pensa a gestão <em>e quem constrói a tecnologia.</em></h1>
<p class="lead">A Avantte nasceu dentro da operação de empresas reais e viu de perto o que trava uma PME: gente demais fazendo trabalho repetitivo e sistemas que não conversam. Por isso o Grupo Avantte tem duas divisões: a Avantte Consultoria, que organiza a gestão e implanta tecnologia e IA na operação, e a AVA Connect, que desenvolve a nossa tecnologia própria.</p></div>${foto('sobre', 'Sala de reunião com vista para São Paulo', { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><div class="split"><div class="card"><h3>Endereço</h3><p>${EMPRESA.rua}<br>${EMPRESA.bairro} · ${EMPRESA.cidade}, ${EMPRESA.uf} · CEP ${EMPRESA.cep}<br>Reuniões presenciais com agendamento.</p></div><div class="card"><h3>Empresa</h3><p>${EMPRESA.legal}<br>CNPJ ${EMPRESA.cnpj}<br><a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a></p></div></div></section>${faixaContador()}${cta()}`;
  return pagina({ rota: '/sobre', titulo: 'Sobre o Grupo Avantte | Consultoria e tecnologia', descricao: 'O Grupo Avantte reúne a Avantte Consultoria e a AVA Connect, divisão de tecnologia com inteligência artificial própria.', corpo, schema: [crumbLd([['Início', '/'], ['Sobre', '/sobre']])] });
}


function privacidade() {
  const sec = (t, html) => `<h2 style="font-size:20px;margin:28px 0 8px">${t}</h2>${html}`;
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">LGPD</div><h1>Política de <em>privacidade.</em></h1>
<p class="lead">Como o Grupo Avantte trata os dados que você informa neste site. Última atualização: 29 de novembro de 2026.</p></div></div></div>
<section class="sec"><div class="card" style="max-width:860px;margin:0 auto;padding:28px 32px">
<p>Esta política vale para o site grupoavantte.com.br, incluindo o diagnóstico empresarial e os formulários de contato. O controlador dos dados é a ${EMPRESA.legal}, CNPJ ${EMPRESA.cnpj}, ${EMPRESA.rua}, ${EMPRESA.bairro}, ${EMPRESA.cidade}/${EMPRESA.uf}, CEP ${EMPRESA.cep}, em linha com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
${sec('1. Quais dados coletamos', `<ul>
<li><b>Contato:</b> nome, empresa, e-mail, WhatsApp e, quando você escreve, o principal desafio da empresa.</li>
<li><b>Diagnóstico:</b> as respostas sobre a gestão da empresa, como segmento, faixa de faturamento, ticket médio, tamanho da equipe e práticas de vendas, crédito, atendimento e processos. São faixas e escolhas, não documentos.</li>
<li><b>Pagamento do relatório:</b> feito na página do Asaas. Não recebemos nem guardamos dados de cartão; recebemos apenas a confirmação do pagamento.</li>
<li><b>Navegação:</b> páginas visitadas e cliques registrados pelo Pixel da Meta (veja o item 5).</li></ul>`)}
${sec('2. Para que usamos', `<ul>
<li>Calcular o resultado do diagnóstico, gerar o relatório com inteligência artificial e enviá-lo para o seu e-mail.</li>
<li>Responder o seu contato pelo WhatsApp ou por e-mail, como você autorizou no formulário.</li>
<li>Enviar até dois lembretes por e-mail sobre o relatório do diagnóstico, com link para cancelar em cada mensagem.</li>
<li>Agendar a reunião de consultoria, quando você pedir.</li>
<li>Emitir a cobrança, cumprir obrigações legais e medir o resultado dos nossos anúncios.</li></ul>
<p>As bases legais são o seu consentimento, a execução do serviço que você pediu, o cumprimento de obrigação legal e o legítimo interesse para medição de anúncios.</p>`)}
${sec('3. Com quem compartilhamos', `<p>Somente com fornecedores necessários para prestar o serviço: hospedagem (Render), inteligência artificial (Anthropic), envio de e-mail (Resend), pagamentos (Asaas) e WhatsApp e anúncios (Meta). Alguns processam dados fora do Brasil, com as salvaguardas previstas na LGPD. Não vendemos dados.</p>`)}
${sec('4. Inteligência artificial', `<p>O relatório do diagnóstico é escrito por inteligência artificial a partir das suas respostas. Ele é uma orientação de gestão e não substitui parecer contábil, jurídico ou tributário. As suas respostas não são usadas para treinar modelos de IA de terceiros.</p>`)}
${sec('5. Cookies e Pixel da Meta', `<p>As páginas do site usam o Pixel da Meta para registrar visitas, início do diagnóstico e envios de formulário, e assim medir os anúncios no Facebook e no Instagram. Você pode limitar esse uso nas configurações de anúncios da sua conta Meta ou bloqueando cookies de terceiros no navegador. O questionário em andamento fica salvo só no seu navegador, para você continuar de onde parou.</p>`)}
${sec('6. Por quanto tempo guardamos', `<p>Guardamos os dados enquanto houver relacionamento comercial ou interesse no diagnóstico e pelo prazo exigido por obrigações legais e fiscais. Você pode pedir a exclusão a qualquer momento.</p>`)}
${sec('7. Seus direitos', `<p>Você pode pedir confirmação do tratamento, acesso, correção, portabilidade, exclusão, informação sobre compartilhamento e revogação do consentimento pelo e-mail <a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a>.</p>`)}
${sec('8. Encarregado de dados', `<p>Contato do encarregado: <a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a>.</p>`)}
</div></section>`;
  return pagina({ rota: '/privacidade', titulo: 'Política de privacidade | Grupo Avantte', descricao: 'Como o Grupo Avantte trata os dados informados no site, no diagnóstico empresarial e nos formulários, conforme a LGPD.', corpo, schema: [crumbLd([['Início', '/'], ['Privacidade', '/privacidade']])] });
}


// ---------- parceria com contadores ----------
// O contador recebe um link próprio (/p/<codigo>) que leva ao diagnóstico grátis; a indicação fica registrada no lead.
const CONTADOR_FAQ = [
  ['A Avantte faz contabilidade?', 'Não. A Avantte não presta serviços contábeis, fiscais ou de folha e não disputa clientes com o escritório parceiro. O contador continua cuidando da contabilidade; a Avantte cuida da gestão, das vendas, do crédito e da cobrança.'],
  ['Quanto o escritório recebe?', 'O parceiro é remunerado por cada contrato fechado a partir das suas indicações. Os percentuais e prazos ficam no termo de parceria, apresentado na conversa de cadastro.'],
  ['O que o meu cliente recebe?', 'Um diagnóstico de gestão feito por IA, em cerca de 8 minutos, com nota geral, nota de 10 áreas e o impacto estimado de cada problema. A versão com notas é grátis.'],
  ['O meu cliente vai ser abordado sem pedir?', 'Não. A Avantte só fala com quem fez o diagnóstico ou pediu contato, e os dados seguem a LGPD e a política de privacidade do site.'],
  ['Como acompanho as minhas indicações?', 'Cada indicação feita pelo seu link fica registrada com o código do escritório, e a equipe Avantte informa o andamento ao parceiro.'],
  ['Preciso vender alguma coisa?', 'Não. Basta enviar o link do diagnóstico aos clientes que você acha que precisam organizar a operação. Entregamos mensagens prontas para WhatsApp e e-mail.'],
];
function parceirosContadores() {
  const extra = '<label>Quantas empresas o escritório atende?<input name="clientes_escritorio" inputmode="numeric" maxlength="20"></label>';
  const corpo = `<div class="top"><div class="crumbs"><a href="/">Início</a> › Parceria para contadores</div>
<div class="hero"><div><div class="eyebrow">Programa de parceria · Escritórios de contabilidade</div><h1>Ofereça um diagnóstico de gestão grátis aos seus clientes <em>e seja remunerado pelos contratos que vierem dele.</em></h1>
<p class="lead">Você é o primeiro a ver quando um cliente está com o caixa apertado, inadimplência alta ou a operação desorganizada. Com o link do escritório, ele faz o diagnóstico da Avantte em 8 minutos e recebe um plano. Você cuida da contabilidade, a Avantte cuida da operação.</p>
<div class="ctas"><a class="btn" href="#contato">Quero ser parceiro</a><a class="btn-line" href="/diagnostico">Ver o diagnóstico</a></div></div>
<div id="contato">${formulario({ origem: 'parceiros/contadores', titulo: 'Quero ser parceiro', botao: 'Quero ser parceiro', mensagem: 'Sou contador e quero conhecer o programa de parceria.', extra })}</div></div></div>
<section class="sec"><h2>Como funciona</h2>${cards([['Cadastro do escritório', 'Conversamos, apresentamos o termo de parceria e criamos o link próprio do escritório, no formato grupoavantte.com.br/p/seu-escritorio.'], ['Você envia o link', 'Para os clientes que precisam organizar vendas, caixa, crédito ou equipe. Entregamos mensagens prontas para WhatsApp e e-mail.'], ['Contrato fechado, parceiro remunerado', 'Cada indicação fica registrada com o código do escritório. Quando vira contrato, o parceiro recebe a comissão prevista no termo.']])}</section>
<section class="sec"><h2>O que o escritório ganha</h2><div class="grid">
<div class="card"><h3>Um serviço consultivo sem trabalho extra</h3><p>O escritório passa a oferecer diagnóstico de gestão sem montar equipe nem metodologia.</p></div>
<div class="card"><h3>Remuneração por indicação</h3><p>Comissão sobre cada contrato fechado a partir do link do escritório, nas condições do termo.</p></div>
<div class="card"><h3>Clientes mais organizados</h3><p>Empresa com vendas, cobrança e números em ordem entrega documentos no prazo e tem fôlego para manter os honorários em dia.</p></div>
<div class="card dark"><h3>Sem conflito com a contabilidade</h3><p>A Avantte não faz contabilidade, fiscal nem folha. O cliente continua sendo do escritório.</p></div></div></section>
<section class="sec"><h2>O que entra em ação nos seus clientes</h2>${produtos(['consultoria', 'cred', 'talk', 'manager'])}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(CONTADOR_FAQ)}</section>${cta('Veja o diagnóstico que o seu cliente vai receber.')}`;
  return pagina({ rota: '/parceiros/contadores', titulo: 'Parceria para contadores: diagnóstico de gestão para os seus clientes | Grupo Avantte',
    descricao: 'Programa de parceria para escritórios de contabilidade: ofereça o diagnóstico de gestão da Avantte aos seus clientes e seja remunerado pelos contratos fechados.',
    corpo, schema: [faqLd(CONTADOR_FAQ), crumbLd([['Início', '/'], ['Parceria para contadores', '/parceiros/contadores']])], produto: 'Avantte Consultoria' });
}

function contato() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Contato</div><h1>Fale com o <em>Grupo Avantte.</em></h1><p class="lead">Deixe seus dados e a AVA chama você no WhatsApp em instantes. Prefere e-mail? Escreva para ${EMPRESA.email}.</p></div><div>${formulario({ origem: 'contato', titulo: 'Envie sua mensagem', botao: 'Enviar' })}</div></div></div>`;
  return pagina({ rota: '/contato', titulo: 'Contato | Grupo Avantte', descricao: 'Fale com o Grupo Avantte: consultoria empresarial e tecnologia com IA para PMEs.', corpo, schema: [crumbLd([['Início', '/'], ['Contato', '/contato']])] });
}

function obrigado() {
  const corpo = `<div class="top"><div class="hero" style="min-height:50vh"><div><div class="eyebrow">Recebemos</div><h1>Obrigado! <em>A AVA já vai chamar você.</em></h1><p class="lead">Fique de olho no seu WhatsApp. Se preferir, continue navegando pelas soluções do grupo.</p><div class="ctas"><a class="btn" href="/solucoes">Ver as soluções</a><a class="btn-line" href="/">Voltar ao início</a></div></div></div></div>`;
  return pagina({ rota: '/obrigado', titulo: 'Recebemos seu contato | Grupo Avantte', descricao: 'Recebemos seu contato.', corpo, noindex: true });
}

function naoEncontrada() {
  const corpo = `<div class="top"><div class="hero" style="min-height:50vh"><div><h1>Página não encontrada.</h1><p class="lead">O endereço pode ter mudado. Veja as soluções ou fale com a gente.</p><div class="ctas"><a class="btn" href="/">Ir para o início</a><a class="btn-line" href="/contato">Contato</a></div></div></div></div>`;
  return pagina({ rota: '/404', titulo: 'Página não encontrada | Grupo Avantte', descricao: 'Página não encontrada.', corpo, noindex: true });
}

// ---------- arquivos para buscadores ----------
export function rotasIndexaveis() {
  return ['/', '/consultoria', '/ava-connect', '/diagnostico', '/parceiros/contadores', '/sobre', '/contato', '/privacidade', ...FAMILIAS.flatMap((f) => [`/${f.id}`, ...f.itens.map((i) => `/${f.id}/${i.slug}`)])];
}
const prioridade = (r) => (r === '/' ? '1.0' : ['/consultoria', '/ava-connect', '/diagnostico'].includes(r) ? '0.9' : r.split('/').length === 2 ? '0.7' : '0.8');
const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rotasIndexaveis().map((r) =>
  `  <url><loc>${BASE()}${r}</loc><lastmod>${ATUALIZADO}</lastmod><changefreq>${r === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${prioridade(r)}</priority></url>`).join('\n')}\n</urlset>\n`;
const robots = () => `User-agent: *\nAllow: /\nDisallow: /obrigado\nDisallow: /f/\n\nSitemap: ${BASE()}/sitemap.xml\n`;
const llms = () => `# Grupo Avantte\n\n> Grupo brasileiro com duas divisões: Avantte Consultoria (consultoria e assessoria empresarial, implantação de tecnologia e IA na operação de PMEs) e AVA Connect (divisão de tecnologia: AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto).\n\n## Principais páginas\n- [Consultoria](${BASE()}/consultoria)\n- [AVA Connect](${BASE()}/ava-connect)\n- [Diagnóstico com IA](${BASE()}/diagnostico): consultoria prévia feita por IA em cerca de 8 minutos; nota geral e de 10 áreas e impacto estimado por ano, grátis; relatório completo com plano de 90 dias por R$ 297, abatidos da consultoria\n${FAMILIAS.map((f) => `\n## ${f.titulo}\n${f.itens.map((i) => `- [${i.nome}](${BASE()}/${f.id}/${i.slug}): ${i.h1}`).join('\n')}`).join('\n')}\n\n## Parcerias\n- [Parceria para contadores](${BASE()}/parceiros/contadores): escritórios de contabilidade indicam o diagnóstico aos clientes e são remunerados pelos contratos fechados\n\n## Contato\n${EMPRESA.email} · ${EMPRESA.rua}, ${EMPRESA.cidade}/${EMPRESA.uf}\n`;

// ---------- roteador por domínio ----------

// IndexNow: avisa Bing (que alimenta o Copilot e a busca do ChatGPT), Yandex e outros sempre que o site é publicado.
const INDEXNOW_KEY = () => (process.env.GRUPO_INDEXNOW_KEY || crypto.createHash('sha256').update('indexnow:' + BASE()).digest('hex').slice(0, 32));
let indexNowAvisado = false;
function avisarIndexNow() {
  if (indexNowAvisado || !process.env.RENDER) return;
  indexNowAvisado = true;
  const host = new URL(BASE()).host;
  setTimeout(() => fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: INDEXNOW_KEY(), keyLocation: `${BASE()}/${INDEXNOW_KEY()}.txt`, urlList: rotasIndexaveis().map((u) => BASE() + u) }) })
    .then((r) => console.log('[indexnow]', r.status)).catch((e) => console.error('[indexnow]', e.message)), 90000);
}
export function rotasGrupo(app) {
  const r = express.Router();
  const html = (fn) => (_req, res) => res.type('html').set('cache-control', 'public, max-age=600').send(fn());
  r.use('/g/f', express.static(FOTOS_DIR, { maxAge: '30d', immutable: true, fallthrough: false }));
  // Os antigos serviços viraram produtos AVA (nov/2026): endereços antigos levam para as páginas novas.
  for (const [de, para] of REDIRECIONA) r.get(de, (_req, res) => res.redirect(301, para));
  for (const g of SOLUCOES) r.get(`/solucoes/${g.slug}`, (_req, res) => res.redirect(301, `/guias/${g.slug}`));
  r.get('/produtos', (_req, res) => res.redirect(301, '/solucoes'));
  r.get('/produtos/:slug', (req, res) => res.redirect(301, `/solucoes/${req.params.slug}`));
  r.get('/g/site.css', (_req, res) => res.type('text/css').set('cache-control', 'public, max-age=86400').send(CSS));
  r.get('/g/og.png', (_req, res) => res.set('cache-control', 'public, max-age=86400').sendFile(path.resolve('public/brand/grupo-og.png')));
  const arq = (nome, tipo) => (_req, res) => res.type(tipo).set('cache-control', 'public, max-age=604800').sendFile(path.resolve(`public/brand/${nome}`));
  r.get('/g/favicon.ico', arq('grupo-favicon.ico', 'image/x-icon'));
  r.get('/favicon.ico', arq('grupo-favicon.ico', 'image/x-icon'));
  r.get('/g/favicon-32.png', arq('grupo-favicon-32.png', 'png'));
  r.get('/g/apple-touch-icon.png', arq('grupo-favicon-180.png', 'png'));
  r.get('/g/logo.png', arq('grupo-simbolo.png', 'png'));
  r.get('/', html(home));
  r.get('/consultoria', html(consultoria));
  r.get('/ava-connect', html(avaConnect));
  criarDiagnosticoWeb({ pagina, esc, faqHtml, foto, BASE, EMPRESA, OK })(r);
  r.get('/sobre', html(sobre));
  r.get('/contato', html(contato));
  r.get('/parceiros/contadores', html(parceirosContadores));
  r.get('/parceiros', (_req, res) => res.redirect(301, '/parceiros/contadores'));
  // Link do parceiro: guarda o código como origem (utm) e leva ao diagnóstico.
  r.get('/p/:codigo', (req, res) => {
    const c = String(req.params.codigo || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
    if (!c) return res.redirect(302, '/diagnostico');
    res.redirect(302, `/diagnostico?utm_source=${c}&utm_medium=parceiro&utm_campaign=contadores`);
  });
  r.get('/privacidade', html(privacidade));
  r.get('/obrigado', (_req, res) => res.type('html').set('cache-control', 'no-store').send(obrigado()));
  for (const f of FAMILIAS) {
    const svc = f.id === 'solucoes';
    r.get(`/${f.id}`, html(() => (svc ? indiceProdutos() : indice(f))));
    for (const i of f.itens) r.get(`/${f.id}/${i.slug}`, html(() => (svc ? produtoPage(i) : f.id === 'perguntas' ? perguntaPage(f, i) : landing(f, i))));
  }
  r.get('/sitemap.xml', (_req, res) => res.type('application/xml').send(sitemap()));
  r.get('/robots.txt', (_req, res) => res.type('text/plain').send(robots()));
  r.get('/llms.txt', (_req, res) => res.type('text/plain').send(llms()));
  r.get(`/${INDEXNOW_KEY()}.txt`, (_req, res) => res.type('text/plain').send(INDEXNOW_KEY()));
  avisarIndexNow();
  // Endereços do site antigo apontam para as páginas novas.
  for (const [de, para] of [['/business', '/consultoria'], ['/o-grupo', '/sobre'], ['/avantte-ia', '/ava-connect'], ['/ia', '/ava-connect'], ['/insights', '/desafios'], ['/global', '/sobre'], ['/capital', '/consultoria']])
    r.get(de, (_req, res) => res.redirect(301, para));
  // Formulários (/f/TOKEN) e chat seguem para as rotas do AVA; o resto é 404 do grupo.
  r.use((req, res, next) => (/^\/(f|api|w|brand)\//.test(req.path) ? next() : res.status(404).type('html').send(naoEncontrada())));

  app.use((req, res, next) => {
    const host = String(req.hostname || '').toLowerCase();
    if (!HOSTS().includes(host)) return next();
    if (host.startsWith('www.')) return res.redirect(301, `${BASE()}${req.originalUrl}`);
    return r(req, res, next);
  });
}
