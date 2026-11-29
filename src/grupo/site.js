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
import { PRODUTOS_AVA, FRENTES, REDIRECIONA } from './servicos.js';
import { tokenFormAvantte, tokenChatAvantte } from '../canais.js';
import { pixelHead } from '../pixel.js';

const HOSTS = () => (process.env.GRUPO_HOSTS || 'grupoavantte.com.br,www.grupoavantte.com.br').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const BASE = () => (process.env.GRUPO_URL || 'https://grupoavantte.com.br').replace(/\/$/, '');
const AVA = 'https://avaconnect.com.br';
const ATUALIZADO = new Date().toISOString().slice(0, 10);
const EMPRESA = { legal: 'AVANTTE ASSESSORIA EMPRESARIAL LTDA', cnpj: '62.699.610/0001-82', email: 'contato@grupoavantte.com.br',
  rua: 'Av. Brigadeiro Faria Lima, 1811, sala 1119', bairro: 'Jardim Paulistano', cidade: 'São Paulo', uf: 'SP', cep: '01452-001' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;

// Famílias de landing pages: rota, nome do índice e conteúdo.
export const FAMILIAS = [
  { id: 'produtos', titulo: 'Produtos', h1: 'Produtos AVA', desc: 'AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto: a IA do Grupo Avantte atendendo, vendendo, cobrando e organizando a sua empresa.', itens: PRODUTOS_AVA },
  { id: 'setores', titulo: 'Setores', h1: 'Consultoria e IA por setor', desc: 'Como a consultoria e a tecnologia AVA ajudam cada tipo de empresa.', itens: SETORES },
  { id: 'desafios', titulo: 'Desafios', h1: 'Desafios que resolvemos', desc: 'Os problemas mais comuns de quem dirige uma PME e como resolver cada um.', itens: DESAFIOS },
  { id: 'solucoes', titulo: 'Soluções', h1: 'Soluções e comparativos', desc: 'Produtos AVA, consultoria de implantação e comparativos para decidir com clareza.', itens: SOLUCOES },
  { id: 'regioes', titulo: 'Regiões', h1: 'Onde atendemos', desc: 'Atendimento online em todo o Brasil, com reuniões presenciais agendadas quando a implantação pede.', itens: REGIOES },
];

const PRODUTOS = {
  talk: { nome: 'AVA Talk', cor: '#0A8F82', txt: 'Atende, qualifica, vende pelo AvaShop, agenda e faz o pós-venda', href: '/produtos/ava-talk',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F6FFF"/><stop offset="1" stop-color="#12D8C4"/></linearGradient></defs><path d="M22 10h56a14 14 0 0 1 14 14v40a14 14 0 0 1-14 14H46L26 94V78h-4A14 14 0 0 1 8 64V24a14 14 0 0 1 14-14z" fill="url(#gT)"/><path d="M33 64L50 28L67 64" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M42 52h16" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>' },
  manager: { nome: 'AVA Manager', cor: '#1F5FD6', txt: 'ERP com agentes de IA em todos os departamentos', href: '/produtos/ava-manager',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F6FFF"/><stop offset="1" stop-color="#7FB2FF"/></linearGradient></defs><rect x="10" y="46" width="22" height="44" rx="7" fill="url(#gM)"/><rect x="39" y="10" width="22" height="80" rx="7" fill="url(#gM)"/><rect x="68" y="32" width="22" height="58" rx="7" fill="url(#gM)"/></svg>' },
  cred: { nome: 'AVA Cred', cor: '#0A7D5C', txt: 'Análise de crédito e cobrança com IA, no software ou com assessoria', href: '/produtos/ava-cred',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E9F7A"/><stop offset="1" stop-color="#12D8C4"/></linearGradient></defs><rect x="8" y="20" width="84" height="60" rx="14" fill="url(#gC)"/><rect x="8" y="34" width="84" height="10" fill="#0B6E57" opacity=".45"/><path d="M30 62l10 9 20-20" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="76" cy="66" r="6" fill="#FFFFFF"/></svg>' },
  growth: { nome: 'AVA Growth', cor: '#D9531E', txt: 'Marketing operado por IA: peças, redes, sites e campanhas medidos até a venda', href: '/produtos/ava-growth',
    svg: '<svg width="42" height="42" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF6B3D"/><stop offset="1" stop-color="#FFC24B"/></linearGradient></defs><rect x="8" y="8" width="84" height="84" rx="22" fill="url(#gG)"/><path d="M24 70L42 50L55 61L76 34" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 32h17v17" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  ponto: { nome: 'AVA Ponto', cor: '#6C4DFF', txt: 'Registro de ponto por reconhecimento facial com IA', href: '/produtos/ava-ponto',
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
  const gsc = process.env.GRUPO_GOOGLE_VERIFICATION; const bing = process.env.GRUPO_BING_VERIFICATION; const ga = (process.env.GRUPO_GA4_ID || '').replace(/[^A-Z0-9-]/gi, '');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(descricao)}"><link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Grupo Avantte">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descricao)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${BASE()}/g/og.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0E1B2E">
${gsc ? `<meta name="google-site-verification" content="${esc(gsc)}">` : ''}${bing ? `<meta name="msvalidate.01" content="${esc(bing)}">` : ''}
<link rel="icon" href="/g/favicon.ico" sizes="any"><link rel="icon" type="image/png" href="/g/favicon-32.png"><link rel="apple-touch-icon" href="/g/apple-touch-icon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/g/site.css?v=${ATUALIZADO}">
${ld({ '@graph': [ORG(), { '@type': 'WebSite', '@id': `${BASE()}/#site`, url: BASE(), name: 'Grupo Avantte', inLanguage: 'pt-BR', publisher: { '@id': `${BASE()}/#org` } }, ...schema] })}
${ga ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');</script>` : ''}
${noindex ? '' : pixelHead(produto)}
</head><body>
<header class="top"><nav class="nav" aria-label="Principal"><a class="logo" href="/">${LOGO}<span>avantte</span></a>
<div class="links"><a href="/produtos">Produtos</a><a href="/consultoria">Consultoria</a><a href="/ava-connect">AVA Connect</a><a href="/setores">Setores</a><a href="/sobre">Sobre</a><a class="btn" href="/diagnostico">Fazer diagnóstico</a></div></nav></header>
${corpo}
${rodape()}
${chat ? `<script src="/w/${chat}.js" async></script>` : ''}
${FORM_JS}
</body></html>`;
}

function rodape() {
  const col = (f, n = 99) => `<div><h4>${f.titulo}</h4>${f.itens.slice(0, n).map((i) => `<a href="/${f.id}/${i.slug}">${esc(i.nome)}</a>`).join('')}<a href="/${f.id}"><b>Ver todos</b></a></div>`;
  return `<footer><div class="fcols">
<div><h4>Grupo Avantte</h4><a href="/consultoria">Avantte Consultoria</a><a href="/ava-connect">AVA Connect</a><a href="/diagnostico">Diagnóstico</a><a href="/sobre">Sobre</a><a href="/contato">Contato</a><a href="${AVA}/privacidade">Privacidade</a></div>
${FAMILIAS.map((f) => col(f, f.id === 'regioes' ? 10 : 8)).join('')}</div>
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
<label>E-mail<input name="email" type="email" autocomplete="email" maxlength="160"></label>
<label>Empresa<input name="empresa" autocomplete="organization" maxlength="160"></label>
${extra}
<label>Qual é o seu principal desafio?<textarea name="mensagem" maxlength="1000">${esc(mensagem)}</textarea></label>
<label class="ok"><input type="checkbox" name="consentimento" value="sim" checked><span>Autorizo o contato pelo WhatsApp e por e-mail, conforme a <a href="${AVA}/privacidade">política de privacidade</a>.</span></label>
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
var d={};new FormData(f).forEach(function(v,k){d[k]=v});d.pagina=location.href;
if(String(d.whatsapp||'').replace(/\\D/g,'').length<10){m.className='msg erro';m.textContent='Confira o WhatsApp com DDD.';return;}
b.disabled=true;m.className='msg';m.textContent='Enviando...';
fetch(f.getAttribute('action'),{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(d)})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.erro||'erro');return j})})
.then(function(){if(window.fbq)fbq('track','Lead',{content_name:f.dataset.origem});if(window.gtag)gtag('event','generate_lead',{form:f.dataset.origem});setTimeout(function(){location.href='/obrigado'},300)})
.catch(function(err){b.disabled=false;m.className='msg erro';m.textContent=err.message&&err.message!=='erro'?err.message:'Não conseguimos enviar agora. Tente de novo ou escreva para ${EMPRESA.email}.'})})});})();
</script>`;

// ---------- blocos ----------
const cards = (lista) => `<div class="grid">${lista.map(([t, d], i) => `<div class="card${i === lista.length - 1 && lista.length === 3 ? ' dark' : ''}"><div class="num">0${i + 1}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div>`;
const produtos = (ids) => `<div class="grid">${ids.map((id) => { const p = PRODUTOS[id]; return `<a class="prod" href="${p.href}">${p.svg}<div><b style="color:${p.cor}">${p.nome}</b><span>${p.txt}</span></div></a>`; }).join('')}</div>`;
const faqHtml = (faq) => faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
const faqLd = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const crumbLd = (lista) => ({ '@type': 'BreadcrumbList', itemListElement: lista.map(([n, r], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${BASE()}${r}` })) });
const cta = (t = 'Descubra em 5 minutos onde a sua empresa está perdendo.') => `<div class="cta"><h2>${esc(t)}</h2><a class="btn" href="/diagnostico">Fazer o diagnóstico</a></div>`;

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

function indice(fam) {
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Grupo Avantte</div><h1>${esc(fam.h1)}</h1><p class="lead">${esc(fam.desc)}</p></div></div></div>
<section class="sec"><div class="grid">${fam.itens.map((i) => `<a class="card" href="/${fam.id}/${i.slug}" style="text-decoration:none;color:#0E1B2E">${fam.id === 'produtos' ? logoProd(i.logo, 48) : ''}<h3>${esc(i.nome)}</h3><p>${esc(i.h1)}</p></a>`).join('')}</div></section>${cta()}`;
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
  const rota = `/produtos/${item.slug}`;
  const descricao = item.sub.length > 155 ? `${item.sub.slice(0, 152).replace(/\s+\S*$/, '')}…` : item.sub;
  const outros = PRODUTOS_AVA.filter((s) => s.slug !== item.slug);
  const calc = item.calc ? `<div class="calc" data-tipo="${item.calc.tipo}"><h3>${esc(item.calc.titulo)}</h3>${item.calc.campos.map(([k, l]) => `<label>${esc(l)}<input name="${k}" inputmode="decimal" autocomplete="off"></label>`).join('')}<p class="calc-out" aria-live="polite">Preencha os campos para ver o resultado.</p><a class="btn" href="#contato">${esc(item.botao)}</a></div>` : '';
  const corpo = `<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/produtos">Produtos</a> › ${esc(item.nome)}</div>
<div class="hero"><div>${logoProd(item.logo, 64)}<div class="eyebrow">Produto AVA · ${esc(item.venda)}</div><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.sub)}</p>
<div class="selo">${OK}<span>${esc(item.selo)}</span></div>
<div class="ctas"><a class="btn" href="#contato">${esc(item.botao)}</a>${calc ? '<a class="btn-line" href="#calc">Fazer a conta</a>' : item.externo ? `<a class="btn-line" href="${item.externo}">Ver planos</a>` : ''}</div></div>
${foto(item.foto, `${item.nome}: empresário acompanhando a operação`, { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><h2>Isso acontece na sua empresa?</h2><div class="grid">${item.dores.map((d) => `<div class="dor">${CHECK}<span>${esc(d)}</span></div>`).join('')}</div></section>
${calc ? `<section class="sec" id="calc"><div class="split" style="align-items:stretch"><div style="flex:1 1 380px"><div class="eyebrow">Faça a conta</div><h2>${esc(item.calc.titulo)}</h2><p style="color:#46546B;font-size:17px;max-width:520px">Os números ficam só na sua tela e, se você quiser, seguem junto com o seu contato para a proposta já chegar certa.</p></div><div style="flex:1 1 380px">${calc}</div></div></section>` : ''}
<section class="sec"><h2>Como funciona</h2>${cards(item.passos)}</section>
${item.versoes ? `<section class="sec"><div class="eyebrow">Como contratar</div><h2>Escolha o formato.</h2><div class="grid">${item.versoes.map(([t, d]) => `<div class="card"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></section>` : ''}
<section class="sec"><h2>O que está incluído</h2><div class="inclui">${item.incluso.map((i) => `<div>${OK}<span>${esc(i)}</span></div>`).join('')}</div></section>
<section class="sec split" id="contato" style="align-items:center"><div style="flex:1 1 420px"><div class="eyebrow">Próximo passo</div><h2>${esc(item.botao)}.</h2><p style="color:#46546B;font-size:17px">Deixe o contato. A AVA chama você no WhatsApp para entender o caso e apresentar a proposta.</p>${item.externo ? `<p style="font-size:15px"><a href="${item.externo}"><b>Ver planos e contratar pelo site da AVA Connect →</b></a></p>` : ''}</div><div style="flex:1 1 420px">${formulario({ origem: `produtos/${item.slug}`, titulo: item.botao, botao: item.botao })}</div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(item.faq)}</section>
<section class="sec"><h2 style="font-size:24px">Outros produtos AVA</h2><div class="grid">${outros.map((o) => `<a class="card" href="/produtos/${o.slug}" style="text-decoration:none;color:#0E1B2E">${logoProd(o.logo)}<h3>${esc(o.nome)}</h3><p>${esc(o.cardTxt)}</p></a>`).join('')}</div></section>
<div class="cta"><h2>${esc(item.selo)}.</h2><a class="btn" href="#contato">${esc(item.botao)}</a></div>${calc ? CALC_JS : ''}`;
  const schema = [crumbLd([['Início', '/'], ['Produtos', '/produtos'], [item.nome, rota]]), faqLd(item.faq),
    { '@type': 'Service', name: item.nome, description: item.sub, provider: { '@id': `${BASE()}/#org` }, areaServed: { '@type': 'Country', name: 'Brasil' }, url: `${BASE()}${rota}` }];
  return pagina({ rota, titulo: item.t, descricao, corpo, schema, produto: item.nome });
}

// As três frentes (vender, receber, equipe) com os serviços de cada uma.
const frentesHtml = () => `<div class="frentes">${FRENTES.map((f) => `<div class="frente">${foto(f.foto, `${f.nome}: empresário com consultor da Avantte`, { cls: 'foto foto-card' })}<h3>${esc(f.nome)}</h3><p>${esc(f.txt)}</p>${f.selo ? `<div class="selo selo-claro">${OK}<span>${esc(f.selo)}</span></div>` : ''}<div class="frente-links">${f.itens.map(([n, h]) => `<a href="${h}">${esc(n)} <span aria-hidden="true">→</span></a>`).join('')}</div></div>`).join('')}</div>`;

const ciclo = () => `<div class="ciclo" role="img" aria-label="Atrair, atender e vender, aprovar o prazo e receber"><div><b>Atrair</b><span>AVA Growth</span></div><i aria-hidden="true">→</i><div><b>Atender e vender</b><span>AVA Talk</span></div><i aria-hidden="true">→</i><div><b>Aprovar o prazo</b><span>AVA Cred</span></div><i aria-hidden="true">→</i><div><b>Receber</b><span>AVA Cred</span></div></div><p class="ciclo-base">Na base: AVA Manager e AVA Ponto organizam os números e a equipe que fazem tudo isso acontecer.</p>`;

const LEAD_IA = 'Você usa o software ou a Avantte opera com a IA por você: nos dois casos, quem faz o trabalho é a AVA.';
function indiceProdutos() {
  const fam = FAMILIAS.find((f) => f.id === 'produtos');
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Produtos AVA</div><h1>Mais clientes, menos inadimplência, <em>dinheiro no caixa.</em></h1><p class="lead">Cinco produtos com a mesma inteligência artificial: atrair, atender, vender, aprovar o crédito, cobrar e organizar a gestão. ${LEAD_IA}</p><div class="ctas"><a class="btn" href="#todos">Ver os produtos</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div></div></div>
<section class="sec"><div class="eyebrow">O caminho do dinheiro</div><h2>Do primeiro anúncio ao dinheiro na conta.</h2>${ciclo()}</section>
<section class="sec" id="frentes"><div class="eyebrow">Três frentes</div><h2>Escolha por onde começar.</h2>${frentesHtml()}</section>
<section class="sec" id="todos"><h2>Todos os produtos</h2><div class="grid">${PRODUTOS_AVA.map((sv) => `<a class="card card-cta" href="/produtos/${sv.slug}" style="text-decoration:none;color:#0E1B2E">${logoProd(sv.logo)}<h3>${esc(sv.nome)}</h3><p>${esc(sv.cardTxt)}</p><b>${esc(sv.botao)} →</b></a>`).join('')}</div></section>${cta()}`;
  return pagina({ rota: '/produtos', titulo: 'Produtos AVA: atendimento, crédito, cobrança, gestão e marketing com IA | Grupo Avantte', descricao: fam.desc, corpo,
    schema: [crumbLd([['Início', '/'], ['Produtos', '/produtos']]), { '@type': 'ItemList', itemListElement: PRODUTOS_AVA.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: `${BASE()}/produtos/${i.slug}`, name: i.nome })) }] });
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
const HOME_FAQ = [['Preciso contratar as duas divisões?', 'Não. Você pode contratar só a consultoria, só um produto AVA ou os dois. Juntas, a implantação fica mais rápida.'],
  ['O diagnóstico é gratuito?', 'Sim. A nota geral, a nota de cada área e o mapa de riscos e oportunidades saem na hora, sem custo. O detalhamento de cada ponto é opcional.'],
  ['Atendem empresas de todo o Brasil?', 'Sim. O atendimento é online para todo o país, com reuniões presenciais agendadas quando o projeto pede.'],
  ['A consultoria só trabalha com os produtos AVA?', 'Não. Implantamos tecnologia e IA também com os sistemas que a empresa já usa.']];

function home() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Grupo Avantte · Consultoria e tecnologia</div>
<h1>Mais clientes, menos inadimplência, <em>dinheiro no caixa.</em></h1>
<p class="lead">A AVA, inteligência artificial do Grupo Avantte, atrai, atende, vende, analisa o crédito e cobra pela sua empresa. ${LEAD_IA}</p>
<div class="ctas"><a class="btn" href="#frentes">Ver os produtos</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div><p class="note">Diagnóstico grátis em cerca de 5 minutos: nota, riscos e oportunidades da sua empresa</p></div>
<div><div class="chat"><div style="font-weight:700;margin-bottom:12px">AVA · <span style="color:#12D8C4;font-weight:500">online</span></div><div class="bubble">Oi! Sou a AVA, a IA do Grupo Avantte. O que mais toma o tempo da sua empresa hoje?</div>
<div class="chips"><a href="/desafios/perder-clientes-no-whatsapp">Atender clientes</a><a href="/desafios/vendas-dependem-do-dono">Vender mais</a><a href="/desafios/fluxo-de-caixa-desorganizado">Organizar o caixa</a><a href="/desafios/controle-de-ponto-e-horas-extras">Controlar o ponto</a><a href="/solucoes/consultoria-para-implantar-ia">Usar IA na operação</a></div></div></div></div>
<div class="strip"><p>Este site é atendido pela AVA, a mesma inteligência artificial que colocamos para trabalhar na sua empresa.</p></div></div>
${fotoBand('home-hero', 'Empresária acompanhando o atendimento aos clientes pelo celular', ' solta')}
<section class="sec" id="frentes"><div class="eyebrow">Produtos AVA</div><h2>Três frentes para o dinheiro entrar e ficar na empresa.</h2>${frentesHtml()}</section>
<section class="sec"><div class="eyebrow">O caminho do dinheiro</div><h2>Do primeiro anúncio ao dinheiro na conta.</h2>${ciclo()}</section>
<section class="sec" id="divisoes"><div class="eyebrow">Um grupo, duas divisões</div><h2>Quem pensa a gestão e quem constrói a tecnologia trabalhando juntos.</h2>
<div class="split"><a class="big card" href="/consultoria" style="color:#0E1B2E">${foto('home-consultoria', 'Empresário e consultor revisando indicadores em reunião', { cls: 'foto foto-card' })}${PRODUTOS.consultoria.svg}<h3>Avantte Consultoria e Assessoria</h3><p>Organizamos gestão, vendas, finanças e processos, e implantamos tecnologia e IA na operação, com a AVA ou com os sistemas que a empresa já usa.</p><b style="color:#077468">Conhecer a consultoria →</b></a>
<a class="big dark" href="/ava-connect" style="color:#fff">${foto('home-ava', 'Empresária acompanhando a IA atender clientes no computador', { cls: 'foto foto-card' })}${PRODUTOS.talk.svg}<h3>AVA Connect</h3><p>A divisão de tecnologia do grupo. Desenvolve a AVA, inteligência artificial própria, e os produtos AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto.</p><b style="color:#12D8C4">Conhecer a AVA Connect →</b></a></div></section>
<section class="sec"><div class="eyebrow">AVA Connect · Produtos</div><h2>Cinco produtos. Uma IA que conhece a sua empresa inteira.</h2>${produtos(['talk', 'cred', 'manager', 'growth', 'ponto'])}</section>
<section class="sec"><div class="eyebrow">Como começar</div><h2>Do diagnóstico à IA trabalhando na operação.</h2>${cards([['Diagnóstico com IA', 'A AVA avalia 10 áreas da empresa e mostra na hora a nota, os riscos e as oportunidades.'], ['Plano e implantação', 'Nossos consultores transformam o diagnóstico em plano e implantam a tecnologia com você.'], ['IA trabalhando 24h', 'A empresa passa a atender, vender e se organizar sem depender de mais contratações.']])}</section>
<section class="sec"><div class="eyebrow">Setores</div><h2>Para quem já passou do improviso.</h2><div class="tags">${SETORES.map((s) => `<a href="/setores/${s.slug}">${esc(s.nome)}</a>`).join('')}</div></section>
<section class="sec"><div class="eyebrow">Desafios</div><h2>O que mais trava as PMEs, e como resolvemos.</h2><div class="grid">${DESAFIOS.slice(0, 6).map((d) => `<a class="card" href="/desafios/${d.slug}" style="text-decoration:none;color:#0E1B2E"><h3>${esc(d.h1)}</h3><p>${esc(d.sub)}</p></a>`).join('')}</div><p><a href="/desafios"><b>Ver todos os desafios →</b></a></p></section>
<section class="sec split" id="contato" style="align-items:center"><div><div class="eyebrow">Fale com a gente</div><h2>Conte o seu desafio. A AVA chama você no WhatsApp em instantes.</h2><p style="color:#46546B;font-size:17px">Um especialista do Grupo Avantte entra na conversa quando o caso pede.</p></div>${formulario({ origem: 'home' })}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(HOME_FAQ)}</section>${cta()}`;
  return pagina({ rota: '/', titulo: 'Grupo Avantte | IA que atende, vende, cobra e organiza a sua PME',
    descricao: 'AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto: a inteligência artificial do Grupo Avantte trabalhando pela sua empresa, com consultoria quando precisa.', corpo, schema: [faqLd(HOME_FAQ)] });
}

function consultoria() {
  const servicos = [['Gestão e processos', 'Vendas, finanças, rotinas e indicadores com dono e meta.'], ['Implantação de IA', 'Atendimento, vendas e rotinas internas rodando com IA, do desenho ao ar.'], ['Integração de sistemas', 'ERP, CRM, WhatsApp e pagamentos conversando entre si.'], ['Treinamento da equipe', 'Pessoas preparadas para trabalhar junto com a IA no dia a dia.'], ['Precificação e margem', 'Custo real, formação de preço e regras de desconto.'], ['Processo comercial', 'Funil, cadência de contato, metas e rotina de vendas.']];
  const faq = [['Como é cobrada a consultoria?', 'Depois do diagnóstico apresentamos o escopo e o investimento; o acompanhamento é mensal.'], ['Vocês atendem fora de São Paulo?', 'Sim, online para todo o Brasil.'], ['Preciso usar os produtos AVA?', 'Não. Recomendamos a AVA quando ela é a melhor opção para o seu caso.']];
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Avantte Consultoria e Assessoria</div><h1>Gestão organizada e <em>tecnologia funcionando na operação.</em></h1>
<p class="lead">Assessoria para a empresa que cresceu mais rápido que os processos: organizamos gestão, vendas e finanças, definimos o que automatizar, implantamos tecnologia e IA e treinamos a equipe.</p>
<div class="ctas"><a class="btn" href="/diagnostico">Começar pelo diagnóstico</a></div></div><div>${formulario({ origem: 'consultoria', titulo: 'Fale com um consultor' })}</div></div></div>
${fotoBand('consultoria', 'Consultor explicando um processo para a equipe de uma empresa')}
<section class="sec"><h2>O que fazemos</h2><div class="grid">${servicos.map(([t, d]) => `<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></section>
<section class="sec"><h2>Produtos AVA que a consultoria implanta</h2><div class="grid">${PRODUTOS_AVA.map((sv) => `<a class="card" href="/produtos/${sv.slug}" style="text-decoration:none;color:#0E1B2E">${logoProd(sv.logo)}<h3>${esc(sv.nome)}</h3><p>${esc(sv.cardTxt)}</p></a>`).join('')}</div></section>
<section class="sec"><h2>Como trabalhamos</h2>${cards([['Diagnóstico', 'A AVA avalia 10 dimensões; o relatório mostra o que corrigir primeiro.'], ['Plano de ação', 'Prioridades, responsáveis e indicadores, com acompanhamento mensal.'], ['Implantação', 'Processos ajustados e tecnologia funcionando na rotina.']])}</section>
<section class="sec"><h2 style="font-size:24px">Desafios que resolvemos</h2><div class="tags">${DESAFIOS.map((d) => `<a href="/desafios/${d.slug}">${esc(d.nome)}</a>`).join('')}</div></section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(faq)}</section>${cta()}`;
  return pagina({ rota: '/consultoria', titulo: 'Consultoria e assessoria empresarial para PMEs | Grupo Avantte', descricao: 'Organizamos gestão, vendas, finanças e processos e implantamos tecnologia e IA na operação de pequenas e médias empresas.',
    corpo, schema: [faqLd(faq), crumbLd([['Início', '/'], ['Consultoria', '/consultoria']]), { '@type': 'Service', name: 'Consultoria e assessoria empresarial', provider: { '@id': `${BASE()}/#org` }, areaServed: { '@type': 'Country', name: 'Brasil' } }], produto: 'Avantte Consultoria' });
}

function avaConnect() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">AVA Connect · Divisão de tecnologia</div><h1>Inteligência artificial que <em>trabalha pela sua empresa.</em></h1>
<p class="lead">A AVA Connect desenvolve a AVA, nossa IA própria, e os produtos que colocam essa inteligência para atrair, atender, vender, analisar o crédito, cobrar, gerenciar e controlar o ponto 24 horas.</p>
<div class="ctas"><a class="btn" href="${AVA}">Ir para o site da AVA Connect</a><a class="btn-line" href="/diagnostico">Fazer o diagnóstico</a></div></div>${foto('ava-connect', 'Empresário analisando um painel de gestão com especialista de tecnologia', { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><h2>Produtos</h2>${produtos(['talk', 'cred', 'manager', 'growth', 'ponto'])}</section>
<section class="sec"><h2>Um cérebro só, em vez de dez sistemas que não conversam.</h2><div class="grid">
<div class="card"><h3>Dados unificados</h3><p>Clientes, vendas, estoque e equipe no mesmo lugar.</p></div><div class="card"><h3>Agentes de IA</h3><p>Cada departamento com um agente que executa, não só sugere.</p></div>
<div class="card"><h3>Integrações</h3><p>WhatsApp oficial, gateways de pagamento e envio.</p></div><div class="card"><h3>Feita no Brasil</h3><p>Pix, LGPD e o jeito brasileiro de vender.</p></div></div></section>
<section class="sec"><h2 style="font-size:24px">Soluções</h2><div class="tags">${SOLUCOES.map((s) => `<a href="/solucoes/${s.slug}">${esc(s.nome)}</a>`).join('')}</div></section>${cta()}`;
  return pagina({ rota: '/ava-connect', titulo: 'AVA Connect: divisão de tecnologia e IA do Grupo Avantte', descricao: 'AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto: inteligência artificial própria que atende, vende, cobra, gerencia e controla o ponto 24 horas.',
    corpo, schema: [crumbLd([['Início', '/'], ['AVA Connect', '/ava-connect']])], produto: 'AVA Talk' });
}

function diagnostico() {
  const setorSel = `<label>Setor<select name="setor"><option value="">Selecione</option>${SETORES.map((s) => `<option>${esc(s.nome)}</option>`).join('')}<option>Outro</option></select></label>`;
  const faq = [['O que é avaliado?', 'Estratégia, vendas, marketing, atendimento, financeiro, precificação, processos, pessoas, tecnologia e sucessão.'], ['Quanto custa?', 'O diagnóstico é gratuito: você recebe a nota geral, a nota de cada área e o mapa de riscos e oportunidades. Se quiser o detalhamento e o plano de ação, o valor aparece no final, antes de qualquer pagamento.'], ['Como recebo?', 'A AVA conduz o diagnóstico pelo WhatsApp e envia o resultado por lá e por e-mail.']];
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Diagnóstico com IA</div><h1>Descubra onde a sua empresa <em>está perdendo dinheiro.</em></h1>
<p class="lead">Em cerca de 5 minutos de conversa com a AVA, você recebe de graça a nota da sua empresa, a nota de cada área, os riscos que estão custando dinheiro agora e as maiores oportunidades de ganho.</p>
<div class="tags">${['Estratégia', 'Vendas', 'Marketing', 'Atendimento', 'Financeiro', 'Precificação', 'Processos', 'Pessoas', 'Tecnologia', 'Sucessão'].map((d) => `<a href="#diag" style="pointer-events:none">${d}</a>`).join('')}</div></div>
<div id="diag">${formulario({ origem: 'diagnostico', titulo: 'Começar o diagnóstico', botao: 'Começar pelo WhatsApp', mensagem: 'Quero fazer o diagnóstico da minha empresa.', extra: setorSel })}</div></div></div>
${fotoBand('diagnostico', 'Empresário fazendo o diagnóstico da empresa pelo celular')}
<section class="sec"><h2>Como funciona</h2>${cards([['Conversa com a AVA', 'Perguntas objetivas pelo WhatsApp, no seu ritmo.'], ['Nota, riscos e oportunidades', 'Resultado na hora, de graça: a nota de cada área e onde estão os maiores riscos e ganhos.'], ['Detalhamento e plano', 'Se quiser, você libera o que causa cada risco, as melhorias de cada área e o plano de ação de 90 dias.']])}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(faq)}</section>`;
  return pagina({ rota: '/diagnostico', titulo: 'Diagnóstico empresarial grátis com IA | Grupo Avantte', descricao: 'Em 5 minutos, a nota da sua empresa, a nota de cada área e o mapa de riscos e oportunidades. Grátis, pelo WhatsApp com a AVA.',
    corpo, schema: [faqLd(faq), crumbLd([['Início', '/'], ['Diagnóstico', '/diagnostico']])], produto: 'Avantte Consultoria' });
}

function sobre() {
  const corpo = `<div class="top"><div class="hero" style="padding-bottom:56px"><div><div class="eyebrow">Sobre o grupo</div><h1>Um grupo que une quem pensa a gestão <em>e quem constrói a tecnologia.</em></h1>
<p class="lead">A Avantte nasceu dentro da operação de empresas reais e viu de perto o que trava uma PME: gente demais fazendo trabalho repetitivo e sistemas que não conversam. Por isso o Grupo Avantte tem duas divisões: a Avantte Consultoria, que organiza a gestão e implanta tecnologia e IA na operação, e a AVA Connect, que desenvolve a nossa tecnologia própria.</p></div>${foto('sobre', 'Sala de reunião com vista para São Paulo', { cls: 'foto foto-hero', eager: true })}</div></div>
<section class="sec"><div class="split"><div class="card"><h3>Endereço</h3><p>${EMPRESA.rua}<br>${EMPRESA.bairro} · ${EMPRESA.cidade}, ${EMPRESA.uf} · CEP ${EMPRESA.cep}<br>Reuniões presenciais com agendamento.</p></div><div class="card"><h3>Empresa</h3><p>${EMPRESA.legal}<br>CNPJ ${EMPRESA.cnpj}<br><a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a></p></div></div></section>${cta()}`;
  return pagina({ rota: '/sobre', titulo: 'Sobre o Grupo Avantte | Consultoria e tecnologia', descricao: 'O Grupo Avantte reúne a Avantte Consultoria e a AVA Connect, divisão de tecnologia com inteligência artificial própria.', corpo, schema: [crumbLd([['Início', '/'], ['Sobre', '/sobre']])] });
}

function contato() {
  const corpo = `<div class="top"><div class="hero"><div><div class="eyebrow">Contato</div><h1>Fale com o <em>Grupo Avantte.</em></h1><p class="lead">Deixe seus dados e a AVA chama você no WhatsApp em instantes. Prefere e-mail? Escreva para ${EMPRESA.email}.</p></div><div>${formulario({ origem: 'contato', titulo: 'Envie sua mensagem', botao: 'Enviar' })}</div></div></div>`;
  return pagina({ rota: '/contato', titulo: 'Contato | Grupo Avantte', descricao: 'Fale com o Grupo Avantte: consultoria empresarial e tecnologia com IA para PMEs.', corpo, schema: [crumbLd([['Início', '/'], ['Contato', '/contato']])] });
}

function obrigado() {
  const corpo = `<div class="top"><div class="hero" style="min-height:50vh"><div><div class="eyebrow">Recebemos</div><h1>Obrigado! <em>A AVA já vai chamar você.</em></h1><p class="lead">Fique de olho no seu WhatsApp. Se preferir, continue navegando pelas soluções do grupo.</p><div class="ctas"><a class="btn" href="/solucoes">Ver soluções</a><a class="btn-line" href="/">Voltar ao início</a></div></div></div></div>`;
  return pagina({ rota: '/obrigado', titulo: 'Recebemos seu contato | Grupo Avantte', descricao: 'Recebemos seu contato.', corpo, noindex: true });
}

function naoEncontrada() {
  const corpo = `<div class="top"><div class="hero" style="min-height:50vh"><div><h1>Página não encontrada.</h1><p class="lead">O endereço pode ter mudado. Veja as soluções ou fale com a gente.</p><div class="ctas"><a class="btn" href="/">Ir para o início</a><a class="btn-line" href="/contato">Contato</a></div></div></div></div>`;
  return pagina({ rota: '/404', titulo: 'Página não encontrada | Grupo Avantte', descricao: 'Página não encontrada.', corpo, noindex: true });
}

// ---------- arquivos para buscadores ----------
export function rotasIndexaveis() {
  return ['/', '/consultoria', '/ava-connect', '/diagnostico', '/sobre', '/contato', ...FAMILIAS.flatMap((f) => [`/${f.id}`, ...f.itens.map((i) => `/${f.id}/${i.slug}`)])];
}
const prioridade = (r) => (r === '/' ? '1.0' : ['/consultoria', '/ava-connect', '/diagnostico'].includes(r) ? '0.9' : r.split('/').length === 2 ? '0.7' : '0.8');
const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rotasIndexaveis().map((r) =>
  `  <url><loc>${BASE()}${r}</loc><lastmod>${ATUALIZADO}</lastmod><changefreq>${r === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${prioridade(r)}</priority></url>`).join('\n')}\n</urlset>\n`;
const robots = () => `User-agent: *\nAllow: /\nDisallow: /obrigado\nDisallow: /f/\n\nSitemap: ${BASE()}/sitemap.xml\n`;
const llms = () => `# Grupo Avantte\n\n> Grupo brasileiro com duas divisões: Avantte Consultoria (consultoria e assessoria empresarial, implantação de tecnologia e IA na operação de PMEs) e AVA Connect (divisão de tecnologia: AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto).\n\n## Principais páginas\n- [Consultoria](${BASE()}/consultoria)\n- [AVA Connect](${BASE()}/ava-connect)\n- [Diagnóstico com IA](${BASE()}/diagnostico): grátis; nota geral, nota por área, riscos e oportunidades\n${FAMILIAS.map((f) => `\n## ${f.titulo}\n${f.itens.map((i) => `- [${i.nome}](${BASE()}/${f.id}/${i.slug}): ${i.h1}`).join('\n')}`).join('\n')}\n\n## Contato\n${EMPRESA.email} · ${EMPRESA.rua}, ${EMPRESA.cidade}/${EMPRESA.uf}\n`;

// ---------- roteador por domínio ----------
export function rotasGrupo(app) {
  const r = express.Router();
  const html = (fn) => (_req, res) => res.type('html').set('cache-control', 'public, max-age=600').send(fn());
  r.use('/g/f', express.static(FOTOS_DIR, { maxAge: '30d', immutable: true, fallthrough: false }));
  // Os antigos serviços viraram produtos AVA (nov/2026): endereços antigos levam para as páginas novas.
  for (const [de, para] of REDIRECIONA) r.get(de, (_req, res) => res.redirect(301, para));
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
  r.get('/diagnostico', html(diagnostico));
  r.get('/sobre', html(sobre));
  r.get('/contato', html(contato));
  r.get('/obrigado', (_req, res) => res.type('html').set('cache-control', 'no-store').send(obrigado()));
  for (const f of FAMILIAS) {
    const svc = f.id === 'produtos';
    r.get(`/${f.id}`, html(() => (svc ? indiceProdutos() : indice(f))));
    for (const i of f.itens) r.get(`/${f.id}/${i.slug}`, html(() => (svc ? produtoPage(i) : landing(f, i))));
  }
  r.get('/sitemap.xml', (_req, res) => res.type('application/xml').send(sitemap()));
  r.get('/robots.txt', (_req, res) => res.type('text/plain').send(robots()));
  r.get('/llms.txt', (_req, res) => res.type('text/plain').send(llms()));
  // Endereços do site antigo apontam para as páginas novas.
  for (const [de, para] of [['/business', '/consultoria'], ['/o-grupo', '/sobre'], ['/avantte-ia', '/ava-connect'], ['/ia', '/ava-connect'], ['/insights', '/desafios'], ['/global', '/sobre'], ['/capital', '/consultoria']])
    r.get(de, (_req, res) => res.redirect(301, para));
  // Formulários (/f/TOKEN) e chat seguem para as rotas do AVA; o resto é 404 do grupo.
  r.use((req, res, next) => (/^\/(f|api|w)\//.test(req.path) ? next() : res.status(404).type('html').send(naoEncontrada())));

  app.use((req, res, next) => {
    const host = String(req.hostname || '').toLowerCase();
    if (!HOSTS().includes(host)) return next();
    if (host.startsWith('www.')) return res.redirect(301, `${BASE()}${req.originalUrl}`);
    return r(req, res, next);
  });
}
