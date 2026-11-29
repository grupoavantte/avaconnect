// Redes sociais da Meta (Instagram e Facebook) — etapa 2a: RECEBER os avisos da Meta.
// Aqui só existem: as tabelas, a verificação do endereço, a conferência da assinatura e a leitura dos avisos.
// Nada é respondido nem enviado nesta etapa; avisos de contas ainda não conectadas são descartados.
import crypto from 'node:crypto';
import { db } from './db.js';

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

/**
 * Etapa 2a: separa os eventos por conta conectada. Ainda NÃO responde nada e NÃO grava conversa.
 * Devolve quantos eventos eram de contas conhecidas e quantos foram descartados.
 */
export function processarEventos(eventos) {
  const r = { recebidos: eventos.length, deContasConectadas: 0, descartados: 0 };
  for (const e of eventos) {
    const conta = db.prepare("SELECT id FROM social_contas WHERE rede = ? AND conta_id = ? AND status = 'ativa'").get(e.rede, e.contaId);
    if (conta) r.deContasConectadas++; else r.descartados++;
  }
  return r;
}

export function rotasSocial(app) {
  app.get('/webhooks/meta', (req, res) => {
    const desafio = verificarEndereco(req.query);
    desafio === null ? res.sendStatus(403) : res.status(200).send(desafio);
  });
  app.post('/webhooks/meta', (req, res) => {
    if (!assinaturaValida(req.rawBody, req.get('x-hub-signature-256'))) return res.sendStatus(401);
    res.sendStatus(200); // responde rápido; o resto não pode derrubar o aviso
    try {
      const r = processarEventos(interpretarAviso(req.body));
      if (r.recebidos) console.log(`[meta] avisos: ${r.recebidos} (de contas conectadas: ${r.deContasConectadas}, descartados: ${r.descartados})`);
    } catch (e) { console.error('[meta] erro ao ler aviso:', e.message); }
  });
}
