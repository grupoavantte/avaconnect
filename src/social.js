// Redes sociais da Meta (Instagram e Facebook).
// Etapa 2a: tabelas, verificação do endereço, conferência da assinatura e leitura dos avisos.
// Etapa 2b: mensagens do Direct e do Messenger entram no mesmo atendimento do WhatsApp (mesma IA, CRM e loja)
//           e a resposta volta pela Meta, dentro da janela de 24h. Contas não conectadas continuam sendo descartadas.
// Comentários e gatilhos: etapa 2d.
// Etapa 2c: conectar as contas pelo painel (login da Meta), token cifrado, renovação automática e alerta.
import crypto from 'node:crypto';
import express from 'express';
import { db, logActivity } from './db.js';
import { handleIncoming } from './engine.js';
import { garantirLead, avisarResponsavel } from './vendas.js';
import { telefoneNoTexto, contatoDoWhatsapp, unirContatos } from './canais.js';
import { canalSocial, periodicas } from './ganchos.js';
import { pode } from './auth.js';
import { publicUrl } from './payments.js';

// ---------- Estrutura (só tabelas novas) ----------
db.exec(`
CREATE TABLE IF NOT EXISTS social_contas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  rede TEXT NOT NULL,
  conta_id TEXT NOT NULL,
  nome TEXT, usuario TEXT,
  token TEXT NOT NULL,
  token_expira TEXT,
  agent_id INTEGER,
  responder_comentarios INTEGER NOT NULL DEFAULT 1,
  esconder_ofensas INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ativa', erro TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(rede, conta_id)
);
CREATE TABLE IF NOT EXISTS social_gatilhos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL,
  conta_id INTEGER NOT NULL REFERENCES social_contas(id) ON DELETE CASCADE,
  post_id TEXT,
  palavras TEXT NOT NULL,
  resposta_publica TEXT,
  instrucao TEXT,
  ativo INTEGER NOT NULL DEFAULT 1, usos INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS social_comentarios (
  comentario_id TEXT PRIMARY KEY, tenant_id INTEGER, conta_id INTEGER, post_id TEXT,
  autor_id TEXT, autor_nome TEXT, texto TEXT,
  acao TEXT,
  resposta TEXT, criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// ---------- Segurança ----------
/** Confere a assinatura X-Hub-Signature-256 com o segredo do app. Sem segredo configurado, recusa tudo. */
export function assinaturaValida(rawBody, header, secret = process.env.META_APP_SECRET) {
  if (!secret) return false;
  if (typeof header !== 'string' || !header.startsWith('sha256=')) return false;
  const esperado = crypto.createHmac('sha256', secret).update(rawBody || Buffer.from('')).digest('hex');
  const recebido = header.slice(7);
  return recebido.length === esperado.length && crypto.timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado));
}

/** Verificação do endereço (GET): só confirma se a senha combina com META_VERIFY_TOKEN. */
export function verificarEndereco(query, token = process.env.META_VERIFY_TOKEN) {
  if (!token) return null;
  if (query?.['hub.mode'] === 'subscribe' && query['hub.verify_token'] === token) return String(query['hub.challenge'] ?? '');
  return null;
}

// ---------- Leitura dos avisos ----------
const corta = (t, n = 2000) => (t == null ? '' : String(t).slice(0, n));

/**
 * Transforma o corpo do aviso da Meta numa lista simples de eventos.
 * Ignora ecos (mensagens enviadas pela própria conta) e comentários feitos pela própria conta.
 */
export function interpretarAviso(body) {
  const eventos = [];
  const objeto = body?.object;
  const rede = objeto === 'instagram' ? 'instagram' : objeto === 'page' ? 'facebook' : null;
  if (!rede) return eventos;
  for (const entry of Array.isArray(body.entry) ? body.entry : []) {
    const contaId = String(entry?.id ?? '');
    if (!contaId) continue;
    for (const m of Array.isArray(entry.messaging) ? entry.messaging : []) {
      const msg = m?.message;
      if (msg) {
        if (msg.is_echo || String(m.sender?.id) === contaId) continue;
        eventos.push({
          rede, contaId, tipo: 'mensagem', de: String(m.sender?.id ?? ''), mid: String(msg.mid ?? ''),
          texto: corta(msg.text), anexos: Array.isArray(msg.attachments) ? msg.attachments.map((a) => a?.type).filter(Boolean) : [],
          resposta_story: !!msg.reply_to?.story, quando: m.timestamp ?? null,
        });
      } else if (m?.postback) {
        eventos.push({ rede, contaId, tipo: 'botao', de: String(m.sender?.id ?? ''), texto: corta(m.postback.title || m.postback.payload), quando: m.timestamp ?? null });
      }
    }
    for (const c of Array.isArray(entry.changes) ? entry.changes : []) {
      const v = c?.value || {};
      if (rede === 'instagram' && (c.field === 'comments' || c.field === 'live_comments')) {
        if (String(v.from?.id) === contaId) continue;
        eventos.push({
          rede, contaId, tipo: 'comentario', comentarioId: String(v.id ?? ''), postId: String(v.media?.id ?? ''),
          respostaDe: v.parent_id ? String(v.parent_id) : null, autorId: String(v.from?.id ?? ''), autorNome: corta(v.from?.username, 100),
          texto: corta(v.text), ao_vivo: c.field === 'live_comments',
        });
      } else if (rede === 'instagram' && c.field === 'mentions') {
        eventos.push({ rede, contaId, tipo: 'mencao', comentarioId: String(v.comment_id ?? ''), midiaId: String(v.media_id ?? '') });
      } else if (rede === 'facebook' && c.field === 'feed' && v.item === 'comment' && v.verb === 'add') {
        if (String(v.from?.id) === contaId) continue;
        eventos.push({
          rede, contaId, tipo: 'comentario', comentarioId: String(v.comment_id ?? ''), postId: String(v.post_id ?? ''),
          respostaDe: v.parent_id && v.parent_id !== v.post_id ? String(v.parent_id) : null,
          autorId: String(v.from?.id ?? ''), autorNome: corta(v.from?.name, 100), texto: corta(v.message),
        });
      }
    }
  }
  return eventos;
}

// ---------- Envio pela Meta ----------
const V = process.env.META_GRAPH_VERSION || process.env.WA_GRAPH_VERSION || 'v21.0';
const API = (rede) => (rede === 'instagram' ? `https://graph.instagram.com/${V}` : `https://graph.facebook.com/${V}`);
const apiDaConta = (conta) => (conta.rede === 'instagram' && conta.via !== 'facebook' ? API('instagram') : API('facebook'));
const NOME_REDE = { instagram: 'Instagram', facebook: 'Facebook' };
const JANELA_MS = 23.5 * 3600e3; // a Meta dá 24h; deixamos uma folga

// ---------- Cifra do token (AES-256-GCM, chave só no Render) ----------
const chaveCifra = () => {
  const k = process.env.SOCIAL_TOKEN_KEY;
  return k && k.length >= 16 ? crypto.createHash('sha256').update('ava-social-token:' + k).digest() : null;
};
export const cifraPronta = () => !!chaveCifra();
export function cifrarToken(texto) {
  const chave = chaveCifra();
  if (!chave) throw new Error('A chave de cifra (SOCIAL_TOKEN_KEY) não está configurada.');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const dados = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return 'enc:v1:' + [iv, c.getAuthTag(), dados].map((b) => b.toString('base64')).join(':');
}
/** Abre o token guardado. Valores antigos sem o prefixo "enc:v1:" são devolvidos como estão (só existem em testes). */
export function abrirToken(guardado) {
  const s = String(guardado || '');
  if (!s.startsWith('enc:v1:')) return s;
  const chave = chaveCifra();
  if (!chave) throw new Error('A chave de cifra (SOCIAL_TOKEN_KEY) não está configurada.');
  const [iv, tag, dados] = s.slice(7).split(':').map((p) => Buffer.from(p, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', chave, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(dados), d.final()]).toString('utf8');
}
// O token só é aberto na hora de usar e nunca vai para log nem para a resposta do painel.
const tokenDaConta = (conta) => abrirToken(conta.token);

async function alertarConta(conta, texto) {
  try {
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(conta.tenant_id);
    if (t) await avisarResponsavel(t, texto);
  } catch (e) { console.error('[social] alerta não enviado:', e.message); }
}
async function marcarErro(conta, mensagem) {
  const era = db.prepare('SELECT status FROM social_contas WHERE id = ?').get(conta.id)?.status;
  db.prepare("UPDATE social_contas SET status = 'erro', erro = ? WHERE id = ?").run(mensagem, conta.id);
  if (era === 'ativa') await alertarConta(conta, `⚠️ O ${NOME_REDE[conta.rede]} ${conta.usuario ? '@' + conta.usuario : conta.nome || ''} parou de atender: ${mensagem} Entre em Configurações → Conexões e conecte a conta de novo.`);
}

/** Quebra o texto em mensagens que cabem no limite da Meta (o Instagram aceita ~1000 bytes por mensagem). */
export function partirTexto(texto, max = 900) {
  const t = String(texto || '').trim();
  if (!t) return [];
  const bytes = (s) => Buffer.byteLength(s);
  if (bytes(t) <= max) return [t];
  const out = []; let atual = '';
  const empurra = (p) => {
    const junto = atual ? `${atual}\n${p}` : p;
    if (bytes(junto) <= max) { atual = junto; return; }
    if (atual) { out.push(atual); atual = ''; }
    if (bytes(p) <= max) { atual = p; return; }
    let linha = '';
    for (const w of p.split(/\s+/)) {
      let palavra = w;
      while (bytes(palavra) > max) {
        const cs = Array.from(palavra); let i = cs.length;
        while (bytes(cs.slice(0, i).join('')) > max) i--;
        if (linha) { out.push(linha); linha = ''; }
        out.push(cs.slice(0, i).join('')); palavra = cs.slice(i).join('');
      }
      const cand = linha ? `${linha} ${palavra}` : palavra;
      if (bytes(cand) <= max) linha = cand; else { out.push(linha); linha = palavra; }
    }
    atual = linha;
  };
  for (const p of t.split(/\n+/)) if (p.trim()) empurra(p.trim());
  if (atual) out.push(atual);
  return out;
}

async function postar(conta, destinatarioId, message, recipient = null) {
  let res; let token;
  try { token = tokenDaConta(conta); }
  catch (e) { await marcarErro(conta, 'Não consegui abrir o acesso guardado (a chave de cifra mudou ou falta).'); return { ok: false, erro: e.message }; }
  try {
    res = await fetch(`${apiDaConta(conta)}/me/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ recipient: recipient || { id: destinatarioId }, ...(conta.rede === 'facebook' && !recipient ? { messaging_type: 'RESPONSE' } : {}), message }),
    });
  } catch (e) { console.error('[meta] sem conexão ao enviar', e.message); return { ok: false, erro: e.message }; }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, data };
  console.error('[meta] erro ao enviar', conta.rede, res.status, data?.error?.code, data?.error?.message);
  if (data?.error?.code === 190) await marcarErro(conta, 'O acesso expirou ou foi removido.');
  return { ok: false, erro: data?.error?.message || String(res.status) };
}

const LINHA_IMAGEM = /^📷\s*(.*?)\s*(https?:\/\/\S+)$/;

/** Entrega a lista de respostas da IA: foto vira imagem anexada, o resto vira texto curto. */
async function entregar(conta, destinatarioId, respostas) {
  let enviadas = 0;
  for (const resp of respostas) {
    const img = String(resp).match(LINHA_IMAGEM);
    if (img) {
      const r = await postar(conta, destinatarioId, { attachment: { type: 'image', payload: { url: img[2] } } });
      if (r.ok) { enviadas++; if (img[1]) { const t = await postar(conta, destinatarioId, { text: partirTexto(img[1])[0] }); if (t.ok) enviadas++; } continue; }
    }
    for (const parte of partirTexto(resp)) { const r = await postar(conta, destinatarioId, { text: parte }); if (!r.ok) return { enviadas, erro: r.erro }; enviadas++; }
  }
  return { enviadas };
}

const dentroDaJanela = (contactId) => {
  const t = db.prepare(`SELECT MAX(m.criado_em) t FROM messages m JOIN conversations c ON c.id = m.conversation_id
    WHERE c.contact_id = ? AND m.autor = 'cliente'`).get(contactId).t;
  return !!t && Date.now() - new Date(t.replace(' ', 'T') + 'Z') < JANELA_MS;
};

/**
 * Envio por iniciativa da empresa (atendente humano, lembretes): só dentro da janela de 24h da Meta.
 * Devolve { enviado, motivo }.
 */
export async function enviarSocial(tenant, contactBase, texto, { tarefa = null, vence = null } = {}) {
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(contactBase.id) || contactBase;
  const m = String(contact.telefone || '').match(/^(ig|fb)_(.+)$/);
  if (!m) return { enviado: false, motivo: 'contato sem rede social' };
  const rede = m[1] === 'ig' ? 'instagram' : 'facebook';
  const falhou = (motivo) => {
    if (tarefa) {
      // O negócio pode já ter passado para o contato do WhatsApp (quando o cliente informou o número).
      const wa = contact.whatsapp_informado ? contatoDoWhatsapp(tenant.id, contact.whatsapp_informado) : null;
      const lead = db.prepare('SELECT id FROM leads WHERE tenant_id = ? AND contact_id = ?').get(tenant.id, contact.id)
        || (wa && db.prepare('SELECT id FROM leads WHERE tenant_id = ? AND contact_id = ?').get(tenant.id, wa.id))
        || garantirLead(tenant, contact, null);
      logActivity(tenant.id, lead.id, `${tarefa} — ${motivo}. Mensagem: "${String(texto).slice(0, 300)}"`, { tipo: 'tarefa', autor: 'sistema', vence_em: vence });
    }
    return { enviado: false, motivo };
  };
  const conta = (contact.social_conta_id && db.prepare("SELECT * FROM social_contas WHERE id = ? AND tenant_id = ? AND status = 'ativa'").get(contact.social_conta_id, tenant.id))
    || db.prepare("SELECT * FROM social_contas WHERE tenant_id = ? AND rede = ? AND status = 'ativa' ORDER BY id LIMIT 1").get(tenant.id, rede);
  if (!conta) return falhou('conta não conectada');
  if (!dentroDaJanela(contact.id)) return falhou('fora da janela de 24h do ' + NOME_REDE[rede]);
  const r = await entregar(conta, m[2], [texto]);
  return r.erro ? falhou('a Meta recusou o envio') : { enviado: true };
}
canalSocial.enviar = enviarSocial;

// ---------- Atendimento ----------
if (!db.prepare('PRAGMA table_info(contacts)').all().some((c) => c.name === 'social_conta_id')) db.exec('ALTER TABLE contacts ADD COLUMN social_conta_id INTEGER');

const filas = new Map(); // uma mensagem por vez por cliente, para as respostas não se embaralharem
const emFila = (chave, fn) => {
  const anterior = filas.get(chave) || Promise.resolve();
  const atual = anterior.catch(() => {}).then(fn);
  filas.set(chave, atual);
  atual.finally(() => { if (filas.get(chave) === atual) filas.delete(chave); }).catch(() => {});
  return atual;
};

const textoDoEvento = (ev) => {
  if (ev.texto) return (ev.resposta_story ? '(Respondeu a um story) ' : '') + ev.texto;
  if (ev.anexos?.length) return `[O cliente enviou ${ev.anexos.includes('image') ? 'uma imagem' : ev.anexos.includes('audio') ? 'um áudio' : ev.anexos.includes('video') ? 'um vídeo' : 'um arquivo'}. Neste canal você ainda não consegue ver nem ouvir: peça com educação que ele escreva o que precisa.]`;
  return '';
};

async function tratarMensagem(conta, ev) {
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(conta.tenant_id);
  if (!tenant) return;
  const texto = textoDoEvento(ev);
  if (!texto || !ev.de) return;
  const chave = `${conta.rede === 'instagram' ? 'ig' : 'fb'}_${ev.de}`;
  db.prepare('INSERT OR IGNORE INTO contacts (tenant_id, telefone) VALUES (?, ?)').run(tenant.id, chave);
  db.prepare('UPDATE contacts SET social_conta_id = ? WHERE tenant_id = ? AND telefone = ?').run(conta.id, tenant.id, chave);
  const r = await handleIncoming(tenant, { telefone: chave, nome: null, texto, waId: ev.mid || null, canal: conta.rede, agentId: conta.agent_id || null });
  if (r.duplicada) return;
  const contact = db.prepare('SELECT * FROM contacts WHERE tenant_id = ? AND telefone = ?').get(tenant.id, chave);
  // Quem entra pelo Instagram/Facebook aparece no CRM com essa origem.
  db.prepare("UPDATE leads SET origem = ? WHERE tenant_id = ? AND contact_id = ? AND origem = 'whatsapp'").run(conta.rede, tenant.id, contact.id);
  const fone = telefoneNoTexto(ev.texto);
  if (fone && contact.whatsapp_informado !== fone) {
    db.prepare('UPDATE contacts SET whatsapp_informado = ? WHERE id = ?').run(fone, contact.id); contact.whatsapp_informado = fone;
    const conv = r.conversation_id ? db.prepare('SELECT * FROM conversations WHERE id = ?').get(r.conversation_id) : null;
    const lead = garantirLead(tenant, contact, conv);
    db.prepare("UPDATE leads SET origem = ? WHERE id = ? AND origem = 'whatsapp'").run(conta.rede, lead.id);
    logActivity(tenant.id, lead.id, `Cliente do ${NOME_REDE[conta.rede]} informou o WhatsApp ${fone}.`, { autor: 'sistema' });
    const wa = contatoDoWhatsapp(tenant.id, fone);
    if (wa) unirContatos(tenant, wa, contact);
  }
  if (r.respostas?.length) {
    const e = await entregar(conta, ev.de, r.respostas);
    if (e.erro) console.error(`[meta] resposta não entregue (${conta.rede}):`, e.erro);
  }
}

// ---------- Comentários com palavra-chave ("Comente DIAGNÓSTICO") ----------
// Quem comenta a palavra recebe a mensagem no Direct (resposta privada da Meta) e uma resposta pública curta.
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const GRUPO_URL = () => (process.env.GRUPO_URL || 'https://grupoavantte.com.br').replace(/\/$/, '');
function gatilhosPadrao(conta) {
  const t = db.prepare('SELECT nome FROM tenants WHERE id = ?').get(conta.tenant_id);
  if (!/^avantte/i.test(t?.nome || '')) return [];
  const utm = `utm_source=${conta.rede}&utm_medium=comentario&utm_campaign=comente_diagnostico`;
  return [{
    id: null, palavras: 'diagnostico',
    resposta_publica: 'Te mandei no Direct! 📩',
    instrucao: `Oi! Aqui está o Diagnóstico da Avantte: a IA avalia 10 áreas da sua gestão em cerca de 8 minutos e mostra onde a empresa está perdendo resultado.\n\n👉 ${GRUPO_URL()}/diagnostico?${utm}\n\nSiga @grupo.avantte para receber conteúdos de gestão toda semana.`,
  }];
}
async function chamarGraph(conta, caminho, corpo) {
  let token; try { token = tokenDaConta(conta); } catch (e) { return { ok: false, erro: e.message }; }
  try {
    const res = await fetch(`${apiDaConta(conta)}/${caminho}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, erro: data?.error?.message || String(res.status) };
  } catch (e) { return { ok: false, erro: e.message }; }
}
async function tratarComentario(conta, ev) {
  if (!conta.responder_comentarios || !ev.comentarioId || !ev.texto || ev.respostaDe || ev.ao_vivo) return;
  if (db.prepare('SELECT 1 FROM social_comentarios WHERE comentario_id = ?').get(ev.comentarioId)) return;
  const texto = semAcento(ev.texto);
  const proprios = db.prepare('SELECT * FROM social_gatilhos WHERE conta_id = ? AND ativo = 1 AND (post_id IS NULL OR post_id = ?)').all(conta.id, ev.postId || '');
  const g = [...proprios, ...gatilhosPadrao(conta)].find((x) => String(x.palavras).split(',').map((p) => semAcento(p).trim()).filter(Boolean).some((p) => texto.includes(p)));
  if (!g) return;
  db.prepare('INSERT OR IGNORE INTO social_comentarios (comentario_id, tenant_id, conta_id, post_id, autor_id, autor_nome, texto, acao) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(ev.comentarioId, conta.tenant_id, conta.id, ev.postId || null, ev.autorId || null, ev.autorNome || null, ev.texto, 'gatilho');
  const dm = await postar(conta, null, { text: partirTexto(g.instrucao)[0] }, { comment_id: ev.comentarioId });
  let publica = null;
  if (g.resposta_publica) {
    publica = conta.rede === 'instagram'
      ? await chamarGraph(conta, `${ev.comentarioId}/replies`, { message: g.resposta_publica })
      : await chamarGraph(conta, `${ev.comentarioId}/comments`, { message: g.resposta_publica });
  }
  db.prepare('UPDATE social_comentarios SET resposta = ? WHERE comentario_id = ?').run(`DM: ${dm.ok ? 'enviada' : 'falhou ' + dm.erro}${publica ? ` · pública: ${publica.ok ? 'ok' : 'falhou'}` : ''}`, ev.comentarioId);
  if (g.id) db.prepare('UPDATE social_gatilhos SET usos = usos + 1 WHERE id = ?').run(g.id);
  // Quem comentou vira lead no CRM, com a origem da rede.
  if (ev.autorId) {
    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(conta.tenant_id);
    const chave = `${conta.rede === 'instagram' ? 'ig' : 'fb'}_${ev.autorId}`;
    db.prepare('INSERT OR IGNORE INTO contacts (tenant_id, telefone, nome) VALUES (?, ?, ?)').run(tenant.id, chave, ev.autorNome || null);
    db.prepare('UPDATE contacts SET social_conta_id = ? WHERE tenant_id = ? AND telefone = ?').run(conta.id, tenant.id, chave);
    const contact = db.prepare('SELECT * FROM contacts WHERE tenant_id = ? AND telefone = ?').get(tenant.id, chave);
    const lead = garantirLead(tenant, contact, null);
    db.prepare("UPDATE leads SET origem = ?, interesse = COALESCE(interesse, ?) WHERE id = ?").run(conta.rede, 'Comentou pedindo o diagnóstico', lead.id);
    logActivity(tenant.id, lead.id, `💬 Comentou "${String(ev.texto).slice(0, 80)}" no ${NOME_REDE[conta.rede]}${ev.autorNome ? ` (@${ev.autorNome})` : ''}. ${dm.ok ? 'Link enviado no Direct.' : 'Não consegui mandar no Direct: ' + dm.erro}`, { autor: 'sistema' });
  }
}

/**
 * Processa os eventos de contas conectadas: mensagens e botões entram no atendimento da IA.
 * Comentários com palavra-chave recebem a mensagem no Direct; menções ainda não são tratadas. Eventos de contas não conectadas são descartados.
 */
export async function processarEventos(eventos) {
  const r = { recebidos: eventos.length, deContasConectadas: 0, descartados: 0, atendidos: 0 };
  const tarefas = [];
  for (const e of eventos) {
    const conta = db.prepare("SELECT * FROM social_contas WHERE rede = ? AND conta_id = ? AND status = 'ativa'").get(e.rede, e.contaId);
    if (!conta) { r.descartados++; continue; }
    r.deContasConectadas++;
    if (e.tipo === 'mensagem' || e.tipo === 'botao') {
      r.atendidos++;
      tarefas.push(emFila(`${conta.id}:${e.de}`, () => tratarMensagem(conta, e)).catch((err) => console.error('[meta] erro ao atender:', err.message)));
    }
    if (e.tipo === 'comentario') {
      r.atendidos++;
      tarefas.push(tratarComentario(conta, e).catch((err) => console.error('[meta] erro no comentário:', err.message)));
    }
  }
  await Promise.all(tarefas);
  return r;
}

// =================== ETAPA 2c: conectar pelo painel ===================
if (!db.prepare('PRAGMA table_info(social_contas)').all().some((c) => c.name === 'renovado_em')) db.exec('ALTER TABLE social_contas ADD COLUMN renovado_em TEXT');

for (const [col, def] of [['via', 'TEXT'], ['pagina_id', 'TEXT']])
  if (!db.prepare('PRAGMA table_info(social_contas)').all().some((c) => c.name === col)) db.exec(`ALTER TABLE social_contas ADD COLUMN ${col} ${def}`);

const CAMPOS_ASSINADOS = {
  instagram: 'messages,messaging_postbacks,messaging_seen,message_reactions,comments,live_comments,mentions',
  facebook: 'messages,messaging_postbacks,feed',
};
const ESCOPOS = {
  instagram: 'instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments',
  facebook: 'pages_show_list,pages_manage_metadata,pages_messaging,pages_read_engagement,pages_manage_engagement,business_management',
};
const REDES = ['instagram', 'facebook'];
const redirectDe = (rede) => `${publicUrl()}/social/callback/${rede}`;
const utc = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

export const configSocial = () => ({
  instagram: !!(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET),
  facebook: !!(process.env.META_APP_ID && process.env.META_APP_SECRET),
  facebook_config: !!process.env.META_FB_CONFIG_ID,
  cifra: cifraPronta(),
  verificacao: !!process.env.META_VERIFY_TOKEN,
});
/**
 * Quem vê e usa as conexões: o administrador da plataforma sempre. O dono de uma empresa só quando
 * SOCIAL_PUBLICO=1 (abre para todas) ou quando a empresa está na lista SOCIAL_EMPRESAS (ex.: "2,5"),
 * usada para a empresa de demonstração da análise da Meta, sem abrir para os clientes.
 */
const empresaLiberada = (tenantId) => String(process.env.SOCIAL_EMPRESAS || '').split(/[\s,;]+/).filter(Boolean).includes(String(tenantId));
const liberado = (user, tenantId) => !!user && (user.admin || (pode(user, 'conexoes') && (process.env.SOCIAL_PUBLICO === '1' || empresaLiberada(tenantId))));

// --- selo assinado do login (diz de qual empresa é a conexão; vale 10 minutos e só uma vez)
const chaveSelo = () => crypto.createHash('sha256').update('ava-social-state:' + (process.env.SOCIAL_TOKEN_KEY || '')).digest();
const assinar = (corpo) => crypto.createHmac('sha256', chaveSelo()).update(corpo).digest('base64url');
const selosUsados = new Map();
export function criarSelo(dados, agora = Date.now()) {
  const corpo = Buffer.from(JSON.stringify({ ...dados, e: agora + 10 * 60e3, n: crypto.randomBytes(8).toString('hex') })).toString('base64url');
  return `${corpo}.${assinar(corpo)}`;
}
export function lerSelo(selo, agora = Date.now()) {
  const [corpo, sig] = String(selo || '').split('.');
  if (!corpo || !sig || !cifraPronta()) return null;
  const esperado = assinar(corpo);
  if (sig.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperado))) return null;
  let d; try { d = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8')); } catch { return null; }
  if (!d?.e || d.e < agora || selosUsados.has(d.n)) return null;
  for (const [n, e] of selosUsados) if (e < agora) selosUsados.delete(n);
  selosUsados.set(d.n, d.e);
  return d;
}

export function urlDeLogin(rede, selo) {
  if (rede === 'instagram') {
    return 'https://www.instagram.com/oauth/authorize?' + new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID, redirect_uri: redirectDe(rede), response_type: 'code', scope: ESCOPOS.instagram, state: selo, force_reauth: 'true' });
  }
  if (process.env.META_FB_CONFIG_ID) {
    // Login do Facebook para Empresas: as permissões vêm da configuração criada no app da Meta.
    return `https://www.facebook.com/${V}/dialog/oauth?` + new URLSearchParams({ client_id: process.env.META_APP_ID, redirect_uri: redirectDe(rede), response_type: 'code', config_id: process.env.META_FB_CONFIG_ID, override_default_response_type: 'true', state: selo });
  }
  return `https://www.facebook.com/${V}/dialog/oauth?` + new URLSearchParams({ client_id: process.env.META_APP_ID, redirect_uri: redirectDe(rede), response_type: 'code', scope: ESCOPOS.facebook, state: selo });
}

/** Chamada à Meta. Nunca coloca token na mensagem de erro. */
async function chamar(url, { method = 'GET', token, form } = {}) {
  let res;
  try { res = await fetch(url, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: form ? new URLSearchParams(form) : undefined }); }
  catch { throw new Error('Não consegui falar com a Meta agora. Tente de novo em instantes.'); }
  const dados = await res.json().catch(() => ({}));
  const erro = dados?.error || (dados?.error_message ? { message: dados.error_message, code: res.status } : null);
  if (!res.ok || erro) { const e = new Error(erro?.error_user_msg || erro?.message || `A Meta respondeu ${res.status}`); e.codigo = erro?.code ?? res.status; throw e; }
  return dados;
}

function salvarConta(tenantId, { rede, contaId, nome, usuario, token, expira, via = null, paginaId = null }) {
  const ex = db.prepare('SELECT * FROM social_contas WHERE rede = ? AND conta_id = ?').get(rede, contaId);
  if (ex && ex.tenant_id !== tenantId && ex.status === 'ativa') throw new Error('Esta conta já está conectada em outra empresa.');
  const guardado = cifrarToken(token);
  if (ex) {
    db.prepare(`UPDATE social_contas SET tenant_id = ?, nome = ?, usuario = ?, token = ?, token_expira = ?, status = 'ativa', erro = NULL, renovado_em = NULL, via = ?, pagina_id = ?,
      agent_id = CASE WHEN tenant_id = ? THEN agent_id ELSE NULL END WHERE id = ?`).run(tenantId, nome || null, usuario || null, guardado, expira || null, via, paginaId, tenantId, ex.id);
    return ex.id;
  }
  return db.prepare('INSERT INTO social_contas (tenant_id, rede, conta_id, nome, usuario, token, token_expira, via, pagina_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(tenantId, rede, contaId, nome || null, usuario || null, guardado, expira || null, via, paginaId).lastInsertRowid;
}

export async function conectarInstagram(tenant, code) {
  const id = process.env.INSTAGRAM_APP_ID; const segredo = process.env.INSTAGRAM_APP_SECRET;
  const t1 = await chamar('https://api.instagram.com/oauth/access_token', { method: 'POST', form: { client_id: id, client_secret: segredo, grant_type: 'authorization_code', redirect_uri: redirectDe('instagram'), code } });
  const curto = t1.access_token || t1.data?.[0]?.access_token;
  if (!curto) throw new Error('A Meta não devolveu o acesso. Tente conectar de novo.');
  const t2 = await chamar('https://graph.instagram.com/access_token?' + new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: segredo, access_token: curto }));
  const token = t2.access_token;
  const perfil = await chamar(`https://graph.instagram.com/${V}/me?fields=user_id,username,name,account_type`, { token });
  const contaId = String(perfil.user_id || t1.user_id || t1.data?.[0]?.user_id || '');
  if (!contaId) throw new Error('Não consegui identificar a conta do Instagram.');
  if (perfil.account_type && !/BUSINESS|MEDIA_CREATOR/i.test(perfil.account_type)) throw new Error('O perfil precisa ser uma conta profissional (Empresa ou Criador de conteúdo).');
  await chamar(`https://graph.instagram.com/${V}/${contaId}/subscribed_apps?` + new URLSearchParams({ subscribed_fields: CAMPOS_ASSINADOS.instagram }), { method: 'POST', token });
  salvarConta(tenant.id, { rede: 'instagram', contaId, nome: perfil.name, usuario: perfil.username, token, expira: utc(Date.now() + (Number(t2.expires_in) || 60 * 86400) * 1000) });
  return { contas: [perfil.username ? '@' + perfil.username : contaId] };
}

export async function conectarFacebook(tenant, code) {
  const id = process.env.META_APP_ID; const segredo = process.env.META_APP_SECRET;
  const t1 = await chamar(`https://graph.facebook.com/${V}/oauth/access_token?` + new URLSearchParams({ client_id: id, client_secret: segredo, redirect_uri: redirectDe('facebook'), code }));
  const t2 = await chamar(`https://graph.facebook.com/${V}/oauth/access_token?` + new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: id, client_secret: segredo, fb_exchange_token: t1.access_token }));
  const paginas = (await chamar(`https://graph.facebook.com/${V}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name}&limit=100`, { token: t2.access_token })).data || [];
  if (!paginas.length) throw new Error('Nenhuma Página foi liberada. Conecte de novo e marque a Página que vai atender.');
  const nomes = []; const avisos = [];
  for (const p of paginas) {
    // Se a Meta não liberou o registro automático dos avisos, a conexão segue e o aviso aparece na tela.
    let registrada = true;
    try { await chamar(`https://graph.facebook.com/${V}/${p.id}/subscribed_apps?` + new URLSearchParams({ subscribed_fields: CAMPOS_ASSINADOS.facebook }), { method: 'POST', token: p.access_token }); }
    catch (e) { registrada = false; console.error(`[social] avisos da Página não registrados: ${e.message}`); avisos.push(`Não consegui registrar os avisos da Página ${p.name}. Confira no painel da Meta se os avisos (webhooks) estão ligados.`); }
    salvarConta(tenant.id, { rede: 'facebook', contaId: String(p.id), nome: p.name, usuario: null, token: p.access_token, expira: null, via: 'facebook', paginaId: String(p.id) }); // token de Página não expira
    nomes.push(p.name);
    const ig = p.instagram_business_account;
    if (ig?.id) {
      // Instagram ligado à Página: o Direct usa o acesso da Página (graph.facebook.com), sem o login do Instagram.
      salvarConta(tenant.id, { rede: 'instagram', contaId: String(ig.id), nome: ig.name || p.name, usuario: ig.username || null, token: p.access_token, expira: null, via: 'facebook', paginaId: String(p.id) });
      nomes.push(ig.username ? '@' + ig.username : String(ig.id));
    } else if (registrada) avisos.push(`A Página ${p.name} não tem um Instagram profissional ligado. Para atender no Instagram, ligue a conta à Página e conecte de novo.`);
  }
  return { contas: nomes, avisos };
}

// --- renovação e vigilância dos acessos (rodada pelo agendador; cada conta é olhada no máximo uma vez por dia)
export async function rotinaTokens() {
  const contas = db.prepare(`SELECT * FROM social_contas WHERE status = 'ativa' AND (renovado_em IS NULL OR renovado_em < datetime('now', '-1 day'))
    AND (rede = 'facebook' OR via = 'facebook' OR (token_expira IS NOT NULL AND token_expira < datetime('now', '+20 days')))`).all();
  const r = { renovadas: 0, falhas: 0, conferidas: 0 };
  for (const c of contas) {
    const dias = c.token_expira ? Math.floor((new Date(c.token_expira.replace(' ', 'T') + 'Z') - Date.now()) / 86400e3) : null;
    try {
      const token = abrirToken(c.token);
      if (c.rede === 'instagram' && c.via !== 'facebook') {
        const n = await chamar('https://graph.instagram.com/refresh_access_token?' + new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: token }));
        db.prepare("UPDATE social_contas SET token = ?, token_expira = ?, renovado_em = datetime('now'), erro = NULL WHERE id = ?")
          .run(cifrarToken(n.access_token), utc(Date.now() + (Number(n.expires_in) || 60 * 86400) * 1000), c.id);
        r.renovadas++;
      } else {
        await chamar(`https://graph.facebook.com/${V}/me?fields=id`, { token });
        db.prepare("UPDATE social_contas SET renovado_em = datetime('now'), erro = NULL WHERE id = ?").run(c.id);
        r.conferidas++;
      }
    } catch (e) {
      r.falhas++;
      db.prepare("UPDATE social_contas SET renovado_em = datetime('now') WHERE id = ?").run(c.id);
      console.error(`[social] não consegui renovar/conferir o acesso (${c.rede} #${c.id}):`, e.message);
      const acabou = e.codigo === 190 || (dias !== null && dias < 0);
      if (acabou) await marcarErro(c, 'O acesso expirou ou foi removido.');
      else if (dias !== null && dias <= 7) await alertarConta(c, `⚠️ O acesso do ${NOME_REDE[c.rede]} ${c.usuario ? '@' + c.usuario : c.nome || ''} vence em ${Math.max(dias, 0)} dia(s) e não consegui renovar. Entre em Configurações → Conexões e conecte a conta de novo.`);
    }
  }
  return r;
}
periodicas.push(() => rotinaTokens().catch((e) => console.error('[social] rotina de acessos:', e.message)));

// --- painel
const contaPublica = (c) => ({
  id: c.id, rede: c.rede, nome: c.nome, usuario: c.usuario, status: c.status, erro: c.erro, agent_id: c.agent_id,
  responder_comentarios: !!c.responder_comentarios, esconder_ofensas: !!c.esconder_ofensas, token_expira: c.token_expira,
  dias_para_vencer: c.token_expira ? Math.floor((new Date(c.token_expira.replace(' ', 'T') + 'Z') - Date.now()) / 86400e3) : null,
});

export function socialRouter(canSee) {
  const r = express.Router();
  // A empresa de destino vem da rota (/tenants/:id/...) ou da conta (/social/contas/:cid).
  const empresaDaRota = (req) => req.params.id ?? (req.params.cid ? db.prepare('SELECT tenant_id FROM social_contas WHERE id = ?').get(Number(req.params.cid))?.tenant_id : null);
  const barra = (req, res, next) => (liberado(req.user, empresaDaRota(req)) ? next() : res.status(403).json({ erro: 'As conexões com Instagram e Facebook ainda não estão liberadas para a sua empresa.' }));
  const daConta = (req, res) => {
    const c = db.prepare('SELECT * FROM social_contas WHERE id = ?').get(Number(req.params.cid));
    if (!c || !canSee(req, c.tenant_id)) { res.sendStatus(404); return null; }
    return c;
  };

  r.get('/tenants/:id/social', barra, (req, res) => {
    if (!canSee(req, req.params.id)) return res.sendStatus(403);
    const contas = db.prepare("SELECT * FROM social_contas WHERE tenant_id = ? AND status <> 'desconectada' ORDER BY id").all(req.params.id).map(contaPublica);
    res.json({ config: configSocial(), contas, retorno: Object.fromEntries(REDES.map((x) => [x, redirectDe(x)])), webhook: `${publicUrl()}/webhooks/meta` });
  });

  r.post('/tenants/:id/social/conectar/:rede', barra, (req, res) => {
    if (!canSee(req, req.params.id)) return res.sendStatus(403);
    if (!pode(req.user, 'conexoes')) return res.status(403).json({ erro: 'Só o dono da conta conecta as redes sociais.' });
    const rede = req.params.rede;
    if (!REDES.includes(rede)) return res.sendStatus(404);
    const cfg = configSocial();
    if (!cfg.cifra) return res.status(400).json({ erro: 'Falta configurar no Render a variável SOCIAL_TOKEN_KEY.' });
    if (!cfg[rede]) return res.status(400).json({ erro: rede === 'instagram' ? 'Faltam no Render as variáveis INSTAGRAM_APP_ID e INSTAGRAM_APP_SECRET.' : 'Faltam no Render as variáveis META_APP_ID e META_APP_SECRET.' });
    res.json({ url: urlDeLogin(rede, criarSelo({ t: Number(req.params.id), u: req.user.userId ?? null, r: rede })) });
  });

  r.put('/social/contas/:cid', barra, (req, res) => {
    const c = daConta(req, res); if (!c) return;
    if (!pode(req.user, 'conexoes')) return res.status(403).json({ erro: 'Só o dono da conta altera as redes sociais.' });
    const b = req.body || {};
    if ('agent_id' in b) {
      const ag = b.agent_id ? db.prepare('SELECT id FROM agents WHERE id = ? AND tenant_id = ?').get(Number(b.agent_id), c.tenant_id) : null;
      if (b.agent_id && !ag) return res.status(400).json({ erro: 'Agente inválido' });
      db.prepare('UPDATE social_contas SET agent_id = ? WHERE id = ?').run(ag ? ag.id : null, c.id);
    }
    for (const k of ['responder_comentarios', 'esconder_ofensas']) if (k in b) db.prepare(`UPDATE social_contas SET ${k} = ? WHERE id = ?`).run(b[k] ? 1 : 0, c.id);
    res.json(contaPublica(db.prepare('SELECT * FROM social_contas WHERE id = ?').get(c.id)));
  });

  // Desconectar não apaga nada: a conta fica marcada como desconectada e o acesso guardado é esvaziado.
  r.delete('/social/contas/:cid', barra, async (req, res) => {
    const c = daConta(req, res); if (!c) return;
    if (!pode(req.user, 'conexoes')) return res.status(403).json({ erro: 'Só o dono da conta desconecta as redes sociais.' });
    const outraNaPagina = c.pagina_id && db.prepare("SELECT 1 FROM social_contas WHERE pagina_id = ? AND id <> ? AND status = 'ativa'").get(c.pagina_id, c.id);
    if (!outraNaPagina) {
      const alvo = c.via === 'facebook' ? c.pagina_id : c.conta_id;
      try { await chamar(`${apiDaConta(c)}/${alvo}/subscribed_apps`, { method: 'DELETE', token: abrirToken(c.token) }); } catch { /* segue: o importante é parar de atender aqui */ }
    }
    db.prepare("UPDATE social_contas SET status = 'desconectada', token = '', token_expira = NULL, erro = NULL WHERE id = ?").run(c.id);
    res.json({ ok: true });
  });
  return r;
}

export function rotasSocial(app) {
  // Retorno do login da Meta (o navegador volta para cá; o selo assinado diz de qual empresa é).
  app.get('/social/callback/:rede', async (req, res) => {
    const rede = req.params.rede;
    if (!REDES.includes(rede)) return res.sendStatus(404);
    const volta = (ok, m, t = '') => res.redirect(`/app?social=${ok ? 'ok' : 'erro'}&m=${encodeURIComponent(m)}${t ? `&t=${t}` : ''}`);
    if (req.query.error || req.query.error_reason) return volta(false, 'A conexão foi cancelada ou a Meta não autorizou.');
    const selo = lerSelo(req.query.state);
    if (!selo || selo.r !== rede) return volta(false, 'O link de conexão venceu ou já foi usado. Comece de novo.');
    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(selo.t);
    if (!tenant) return volta(false, 'Empresa não encontrada.');
    try {
      const r = await (rede === 'instagram' ? conectarInstagram : conectarFacebook)(tenant, String(req.query.code || '').replace(/#_$/, ''));
      volta(true, `Conectado: ${r.contas.join(', ')}${r.avisos?.length ? ' · Atenção: ' + r.avisos.join(' ') : ''}`, tenant.id);
    } catch (e) { console.error('[social] conexão:', e.message); volta(false, e.message, tenant.id); }
  });
  app.get('/webhooks/meta', (req, res) => {
    const desafio = verificarEndereco(req.query);
    desafio === null ? res.sendStatus(403) : res.status(200).send(desafio);
  });
  app.post('/webhooks/meta', (req, res) => {
    if (!assinaturaValida(req.rawBody, req.get('x-hub-signature-256'))) return res.sendStatus(401);
    res.sendStatus(200); // responde rápido; o atendimento segue em segundo plano
    let eventos;
    try { eventos = interpretarAviso(req.body); } catch (e) { return console.error('[meta] erro ao ler aviso:', e.message); }
    processarEventos(eventos)
      .then((r) => { if (r.recebidos) console.log(`[meta] avisos: ${r.recebidos} (de contas conectadas: ${r.deContasConectadas}, atendidos: ${r.atendidos}, descartados: ${r.descartados})`); })
      .catch((e) => console.error('[meta] erro ao processar aviso:', e.message));
  });
}
