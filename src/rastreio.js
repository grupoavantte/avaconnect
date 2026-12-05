// Rastreio para anúncios: tag do Google (GA4 + Google Ads), verificação dos buscadores e
// API de Conversões da Meta (eventos enviados pelo servidor, que o iPhone e os bloqueadores não cortam).
//
// Variáveis (todas opcionais; sem elas nada é enviado):
//   GRUPO_GA4_ID / AVA_GA4_ID           G-XXXXXXX do Google Analytics de cada site
//   GOOGLE_ADS_ID                       AW-XXXXXXX (tag de remarketing e conversão, vale para os dois sites)
//   GOOGLE_ADS_LEAD_LABEL               rótulo da conversão "Lead" no Google Ads (AW-XXX/<rótulo>)
//   GRUPO_GOOGLE_VERIFICATION / AVA_GOOGLE_VERIFICATION / GRUPO_BING_VERIFICATION / AVA_BING_VERIFICATION
//   META_CAPI_TOKEN                     token da API de Conversões do pixel (Gerenciador de Eventos)
//   GRUPO_META_PIXEL_ID / GRUPO_META_CAPI_TOKEN   pixel próprio do site do grupo (se não houver, usa o do AVA)
import crypto from 'node:crypto';
import { pixelId } from './pixel.js';

const limpa = (v) => String(v || '').replace(/[^A-Z0-9-]/gi, '');
const escA = (s) => String(s).replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));

export const pixelGrupo = () => String(process.env.GRUPO_META_PIXEL_ID || '').replace(/\D/g, '') || pixelId();

/** Metatags de verificação do Google Search Console e do Bing para o site ('grupo' ou 'ava'). */
export function verificacao(site) {
  const P = site === 'grupo' ? 'GRUPO' : 'AVA';
  const g = process.env[`${P}_GOOGLE_VERIFICATION`]; const b = process.env[`${P}_BING_VERIFICATION`];
  return `${g ? `<meta name="google-site-verification" content="${escA(g)}">` : ''}${b ? `<meta name="msvalidate.01" content="${escA(b)}">` : ''}`;
}

/** Tag do Google (gtag.js) com GA4 e Google Ads, mais window.avtLead() que avisa Meta e Google de um lead com o mesmo ID. */
export function tagGoogle(site) {
  const ga = limpa(site === 'grupo' ? process.env.GRUPO_GA4_ID : process.env.AVA_GA4_ID);
  const ads = limpa(process.env.GOOGLE_ADS_ID);
  const label = String(process.env.GOOGLE_ADS_LEAD_LABEL || '').replace(/[^A-Za-z0-9_-]/g, '');
  const ids = [ga, ads].filter(Boolean);
  const lead = `window.avtLead=function(nome,eid,extra){try{if(window.fbq)fbq('track','Lead',Object.assign({content_name:nome},extra||{}),eid?{eventID:eid}:undefined)}catch(e){}
try{if(window.gtag){gtag('event','generate_lead',{form:nome});${ads && label ? `gtag('event','conversion',{send_to:'${ads}/${label}',transaction_id:eid||undefined});` : ''}}}catch(e){}};`;
  if (!ids.length) return `<script>${lead}</script>`;
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${ids[0]}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());${ids.map((i) => `gtag('config','${i}');`).join('')}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(a&&/wa\\.me|whatsapp\\.com/.test(a.href||''))gtag('event','contact',{method:'whatsapp'});});${lead}</script>`;
}

/** Tudo o que vai no <head> de uma página do site AVA (além do pixel). */
export const headAva = () => `${verificacao('ava')}\n${tagGoogle('ava')}`;

// ---------- API de Conversões da Meta ----------
const sha = (v) => (v ? crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex') : undefined);
const soDig = (v) => String(v || '').replace(/\D/g, '');
function fone(v) { let d = soDig(v); if (!d) return ''; if (d.length <= 11) d = `55${d}`; return d; }
function cookie(req, nome) {
  const m = String(req?.headers?.cookie || '').match(new RegExp(`(?:^|;\\s*)${nome}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

/** Dados de quem fez a requisição, para a Meta casar o evento com a pessoa (ip, navegador, cookies do pixel). */
export function contextoReq(req) {
  if (!req) return {};
  const ip = String(req.headers?.['x-forwarded-for'] || req.ip || '').split(',')[0].trim() || undefined;
  return { ip, ua: req.headers?.['user-agent'], fbp: cookie(req, '_fbp'), fbc: cookie(req, '_fbc'), url: req.get?.('referer') || undefined };
}

/**
 * Envia um evento para a API de Conversões. Nunca lança erro (rastreio não pode derrubar um atendimento).
 * site: 'grupo' | 'ava'. fonte: 'website' (padrão) ou 'chat' (contato no WhatsApp/Direct).
 */
export async function eventoMeta({ site = 'ava', evento, eventId, telefone, email, nome, ctx = {}, fonte = 'website', dados = {} }) {
  const grupo = site === 'grupo';
  const pixel = grupo ? pixelGrupo() : pixelId();
  const token = (grupo && process.env.GRUPO_META_PIXEL_ID ? process.env.GRUPO_META_CAPI_TOKEN : null) || process.env.META_CAPI_TOKEN;
  if (!pixel || !token || !evento) return { ok: false, motivo: 'sem pixel ou token' };
  const [pn, ...resto] = String(nome || '').trim().split(/\s+/);
  const user = { ph: telefone ? [sha(fone(telefone))] : undefined, em: email ? [sha(email)] : undefined,
    fn: pn ? [sha(pn)] : undefined, ln: resto.length ? [sha(resto[resto.length - 1])] : undefined, country: [sha('br')],
    client_ip_address: ctx.ip, client_user_agent: ctx.ua, fbp: ctx.fbp, fbc: ctx.fbc };
  for (const k of Object.keys(user)) if (user[k] === undefined || (Array.isArray(user[k]) && user[k][0] === undefined)) delete user[k];
  const ev = { event_name: evento, event_time: Math.floor(Date.now() / 1000), action_source: fonte, user_data: user, custom_data: dados };
  if (eventId) ev.event_id = String(eventId);
  if (fonte === 'website') ev.event_source_url = ctx.url || (grupo ? 'https://grupoavantte.com.br/' : 'https://avaconnect.com.br/');
  const corpo = { data: [ev] };
  if (process.env.META_CAPI_TEST_CODE) corpo.test_event_code = process.env.META_CAPI_TEST_CODE;
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000) });
    if (!r.ok) { console.warn('[rastreio] Meta recusou o evento', evento, r.status, (await r.text()).slice(0, 300)); return { ok: false }; }
    return { ok: true };
  } catch (e) { console.warn('[rastreio] falha ao enviar evento', evento, e.message); return { ok: false }; }
}

/** Atalho que não espera a resposta. */
export const eventoMetaBg = (o) => { eventoMeta(o).catch(() => {}); };
