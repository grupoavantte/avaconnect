// Ajustes dos planos feitos pelo administrador da plataforma (preço, implantação, limites e recursos).
// Os valores ficam no banco e sobrepõem os padrões de plans.js. Valem para o site, o checkout e as assinaturas NOVAS;
// assinaturas já criadas no gateway mantêm o valor contratado até serem renegociadas.
import { db } from './db.js';
import { PLANS } from './plans.js';

db.exec(`CREATE TABLE IF NOT EXISTS plan_ajustes (
  id TEXT PRIMARY KEY,
  dados TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_por TEXT
);`);

const EDITAVEIS = {
  preco_mensal: 'dinheiro', implantacao: 'dinheiro', conversas_mes: 'inteiro', agentes: 'inteiro',
  numeros_whatsapp: 'inteiro', limite_base_conhecimento: 'inteiro', vendas: 'bool', modelo_avancado: 'bool', recursos: 'lista',
};
const PADROES = Object.fromEntries(Object.entries(PLANS).map(([id, p]) => [id, Object.fromEntries(Object.keys(EDITAVEIS).map((k) => [k, structuredClone(p[k])]))]));

export function validarAjuste(id, b = {}) {
  if (!PLANS[id]) return { erro: 'Plano inexistente' };
  const out = {};
  for (const [k, tipo] of Object.entries(EDITAVEIS)) {
    if (b[k] === undefined) continue;
    const v = b[k];
    if (tipo === 'texto') { const s = String(v).trim(); if (!s || s.length > 40) return { erro: 'Nome do plano: 1 a 40 caracteres' }; out[k] = s; }
    if (tipo === 'dinheiro') { const n = Math.round(Number(String(v).replace(',', '.')) * 100) / 100; if (!(n >= 0 && n <= 1e6)) return { erro: `Valor inválido em ${k}` }; out[k] = n; }
    if (tipo === 'inteiro') { const n = Math.floor(Number(v)); if (!(n >= 1 && n <= 1e7)) return { erro: `Número inválido em ${k}` }; out[k] = n; }
    if (tipo === 'bool') out[k] = v === true || v === 1 || v === '1' || v === 'true';
    if (tipo === 'lista') { const l = (Array.isArray(v) ? v : String(v).split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 30); if (!l.length) return { erro: 'Informe pelo menos 1 recurso' }; out[k] = l; }
  }
  if (out.preco_mensal === 0) return { erro: 'A mensalidade não pode ser zero' };
  return { dados: out };
}

/** Aplica no objeto PLANS (em memória) os ajustes salvos no banco. */
export function aplicarAjustes() {
  for (const [id, padrao] of Object.entries(PADROES)) Object.assign(PLANS[id], structuredClone(padrao));
  for (const r of db.prepare('SELECT id, dados FROM plan_ajustes').all()) {
    if (!PLANS[r.id]) continue;
    try { Object.assign(PLANS[r.id], JSON.parse(r.dados)); } catch {}
  }
}

export function salvarAjuste(id, b, autor) {
  const v = validarAjuste(id, b);
  if (v.erro) return v;
  const atual = db.prepare('SELECT dados FROM plan_ajustes WHERE id = ?').get(id);
  const dados = { ...(atual ? JSON.parse(atual.dados) : {}), ...v.dados };
  db.prepare(`INSERT INTO plan_ajustes (id, dados, atualizado_por) VALUES (?,?,?)
    ON CONFLICT(id) DO UPDATE SET dados = excluded.dados, atualizado_em = datetime('now'), atualizado_por = excluded.atualizado_por`).run(id, JSON.stringify(dados), autor || null);
  aplicarAjustes();
  return { ok: true, plano: PLANS[id] };
}

export function restaurarPadrao(id) {
  if (!PLANS[id]) return { erro: 'Plano inexistente' };
  db.prepare('DELETE FROM plan_ajustes WHERE id = ?').run(id);
  aplicarAjustes();
  return { ok: true, plano: PLANS[id] };
}

export const padraoDo = (id) => PADROES[id];
aplicarAjustes();
