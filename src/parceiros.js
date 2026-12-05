// Programa de parceiros do Grupo Avantte (dez/2026): contadores, advogados, consultores, RH e outros negócios
// que atendem empresas indicam clientes e recebem comissão. Tudo online: cadastro, aceite eletrônico do termo,
// link próprio, painel e e-mail com o material. Este arquivo guarda as regras e os dados; as páginas ficam em grupo/parceiros-web.js.
import crypto from 'node:crypto';
import { db, logActivity } from './db.js';

db.exec(`
CREATE TABLE IF NOT EXISTS parceiros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE NOT NULL,
  token TEXT UNIQUE NOT NULL,
  segmento TEXT, empresa TEXT, razao_social TEXT, cnpj TEXT UNIQUE,
  responsavel TEXT, cargo TEXT, email TEXT, whatsapp TEXT, cidade TEXT,
  status TEXT NOT NULL DEFAULT 'ativo',
  termo_versao TEXT, termo_hash TEXT, aceite_em TEXT, aceite_ip TEXT, aceite_ua TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS parceiro_indicacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  tenant_id INTEGER, lead_id INTEGER UNIQUE, contact_id INTEGER,
  origem TEXT, empresa TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS parceiro_comissoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  indicacao_id INTEGER REFERENCES parceiro_indicacoes(id),
  ref TEXT UNIQUE, descricao TEXT, base REAL, percentual REAL, valor REAL,
  status TEXT NOT NULL DEFAULT 'a_pagar',
  pago_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);`);

export const SEGMENTOS = [
  { id: 'contadores', nome: 'Escritórios de contabilidade', curto: 'Contadores' },
  { id: 'advogados', nome: 'Escritórios de advocacia', curto: 'Advogados' },
  { id: 'consultores', nome: 'Consultorias e consultores', curto: 'Consultores' },
  { id: 'rh', nome: 'Empresas de RH e recrutamento', curto: 'RH' },
  { id: 'outros', nome: 'Outros negócios que atendem empresas', curto: 'Outros' },
];
export const segmentoNome = (id) => SEGMENTOS.find((s) => s.id === id)?.nome || 'Parceiro';

/** Percentuais da comissão. Mudar aqui (ou nas variáveis do Render) muda o termo: suba TERMO_VERSAO junto. */
const pct = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : d; };
export const COMISSAO = () => ({
  diagnostico: pct(process.env.PARCEIRO_PCT_DIAGNOSTICO, 10),
  implantacao: pct(process.env.PARCEIRO_PCT_IMPLANTACAO, 10),
  mensalidade: pct(process.env.PARCEIRO_PCT_MENSALIDADE, 0),
  meses: Math.max(0, Math.min(36, Number(process.env.PARCEIRO_MESES_MENSALIDADE) || 12)),
});
export const TERMO_VERSAO = process.env.PARCEIRO_TERMO_VERSAO || '2026-12-05';
export const JANELA_DIAS = 90; // validade da indicação depois do primeiro acesso pelo link

// ---------- CNPJ ----------
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
export function cnpjValido(c) {
  c = soDigitos(c);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (base) => { let soma = 0, peso = base.length - 7; for (const n of base) { soma += Number(n) * peso--; if (peso < 2) peso = 9; } const r = soma % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(c.slice(0, 12)); const d2 = dv(c.slice(0, 12) + d1);
  return c.endsWith(`${d1}${d2}`);
}
export const formatarCnpj = (c) => soDigitos(c).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

/** Consulta pública do CNPJ (BrasilAPI). Sem resposta em 6 s, segue sem a checagem. */
export async function consultarCnpj(cnpj) {
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${soDigitos(cnpj)}`, { signal: AbortSignal.timeout(6000) });
    if (r.status === 404) return { existe: false };
    if (!r.ok) return null;
    const j = await r.json();
    return { existe: true, razao_social: j.razao_social || null, ativa: /ATIVA/i.test(String(j.descricao_situacao_cadastral || '')), municipio: j.municipio, uf: j.uf };
  } catch { return null; }
}

// ---------- código e token ----------
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(ltda|me|epp|eireli|s\/?a|sociedade|individual|unipessoal|de|da|do|das|dos|e)\b/g, ' ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28).replace(/-+$/g, '');
export function novoCodigo(nome) {
  const base = slug(nome) || 'parceiro';
  for (let i = 0; i < 50; i++) {
    const c = i === 0 ? base : `${base}-${i + 1}`;
    if (!db.prepare('SELECT 1 FROM parceiros WHERE codigo = ?').get(c)) return c;
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}
export const limparCodigo = (c) => String(c || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);

export const parceiroPorCodigo = (c) => (c ? db.prepare("SELECT * FROM parceiros WHERE codigo = ? AND status = 'ativo'").get(limparCodigo(c)) : null);
export const parceiroPorToken = (t) => (t ? db.prepare('SELECT * FROM parceiros WHERE token = ?').get(String(t)) : null);

/** Cadastro com aceite eletrônico do termo (data, hora, IP, navegador, versão e hash do texto aceito). */
export function criarParceiro(d, { ip, ua, termoTexto }) {
  const token = crypto.randomBytes(24).toString('hex');
  const codigo = novoCodigo(d.empresa);
  const hash = crypto.createHash('sha256').update(termoTexto).digest('hex');
  db.prepare(`INSERT INTO parceiros (codigo, token, segmento, empresa, razao_social, cnpj, responsavel, cargo, email, whatsapp, cidade,
      termo_versao, termo_hash, aceite_em, aceite_ip, aceite_ua) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),?,?)`)
    .run(codigo, token, d.segmento, d.empresa, d.razao_social || null, soDigitos(d.cnpj), d.responsavel, d.cargo || null, d.email, d.whatsapp, d.cidade || null,
      TERMO_VERSAO, hash, String(ip || '').slice(0, 64), String(ua || '').slice(0, 300));
  return parceiroPorToken(token);
}

// ---------- rastreio das indicações ----------
/** Código do parceiro guardado no navegador pelo link /p/<codigo> (cookie de 90 dias). */
export function codigoDoCookie(req) {
  const m = /(?:^|;\s*)avt_parc=([a-z0-9-]{2,40})/.exec(String(req?.headers?.cookie || ''));
  return m ? m[1] : null;
}
/** Código da indicação no formulário (UTM do link do parceiro) ou no cookie. */
export function codigoDaRequisicao(req, utm = {}) {
  if (utm && utm.utm_medium === 'parceiro' && utm.utm_source) return limparCodigo(utm.utm_source);
  return codigoDoCookie(req);
}
/** Código escrito na primeira mensagem do WhatsApp ("Indicação: codigo"). */
export function codigoNoTexto(texto) {
  const m = /indica[çc][ãa]o\s*(?:de|do|da)?\s*[:#-]?\s*([a-z0-9][a-z0-9-]{1,39})/i.exec(String(texto || ''));
  return m ? limparCodigo(m[1]) : null;
}

/**
 * Registra o lead como indicação do parceiro. Regras do termo: vale o primeiro parceiro registrado
 * e contato que já estava na base da Avantte há mais de 1 dia não gera indicação.
 */
export function atribuirIndicacao({ tenantId, leadId, codigo, origem, empresa = null }) {
  try {
    const p = parceiroPorCodigo(codigo);
    if (!p || !leadId) return null;
    const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
    if (!lead) return null;
    const ja = db.prepare('SELECT * FROM parceiro_indicacoes WHERE lead_id = ?').get(leadId);
    if (ja) return ja.parceiro_id === p.id ? ja : null;
    const antigo = db.prepare("SELECT 1 FROM leads WHERE id = ? AND criado_em < datetime('now', '-1 day')").get(leadId);
    if (antigo) { logActivity(tenantId, leadId, `Chegou pelo link do parceiro ${p.empresa} (${p.codigo}), mas já era contato da Avantte: não gera indicação.`, { autor: 'sistema' }); return null; }
    db.prepare('INSERT INTO parceiro_indicacoes (parceiro_id, tenant_id, lead_id, contact_id, origem, empresa) VALUES (?,?,?,?,?,?)')
      .run(p.id, tenantId, leadId, lead.contact_id, String(origem || '').slice(0, 40), empresa || lead.empresa || null);
    logActivity(tenantId, leadId, `Indicado pelo parceiro ${p.empresa} (${segmentoNome(p.segmento)}, código ${p.codigo}) via ${origem}. Comissão conforme o termo de parceria.`, { autor: 'sistema' });
    db.prepare("UPDATE leads SET resumo = COALESCE(resumo, '') || ? WHERE id = ?").run(` [Indicação: ${p.empresa}]`, leadId);
    return db.prepare('SELECT * FROM parceiro_indicacoes WHERE lead_id = ?').get(leadId);
  } catch (e) { console.error('[parceiros] atribuir', e.message); return null; }
}

const indicacaoDoContato = (tenantId, contactId) => db.prepare('SELECT * FROM parceiro_indicacoes WHERE tenant_id = ? AND contact_id = ? ORDER BY id LIMIT 1').get(tenantId, contactId);

function lancar({ parceiroId, indicacaoId, ref, descricao, base, percentual }) {
  const valor = Math.round(Number(base) * Number(percentual)) / 100;
  if (!(valor > 0)) return null;
  db.prepare('INSERT OR IGNORE INTO parceiro_comissoes (parceiro_id, indicacao_id, ref, descricao, base, percentual, valor) VALUES (?,?,?,?,?,?,?)')
    .run(parceiroId, indicacaoId, ref, descricao, Number(base), Number(percentual), valor);
  return db.prepare('SELECT * FROM parceiro_comissoes WHERE ref = ?').get(ref);
}

/** Diagnóstico pago por um cliente indicado: lança a comissão sozinho (chamado na confirmação do pagamento). */
export function comissaoDiagnostico(diag) {
  try {
    const ind = diag && indicacaoDoContato(diag.tenant_id, diag.contact_id);
    if (!ind || !(Number(diag.valor) > 0)) return null;
    const c = lancar({ parceiroId: ind.parceiro_id, indicacaoId: ind.id, ref: `diag-${diag.id}`, descricao: 'Diagnóstico pago', base: diag.valor, percentual: COMISSAO().diagnostico });
    if (c && ind.lead_id) logActivity(diag.tenant_id, ind.lead_id, `Comissão de parceiro lançada: ${brl(c.valor)} (${c.percentual}% do diagnóstico).`, { autor: 'sistema' });
    return c;
  } catch (e) { console.error('[parceiros] comissão do diagnóstico', e.message); return null; }
}

/** Venda fechada com cliente indicado (lançada pela equipe no painel interno). */
export function registrarVenda({ indicacaoId, tipo, base, descricao }) {
  const ind = db.prepare('SELECT * FROM parceiro_indicacoes WHERE id = ?').get(indicacaoId);
  if (!ind) throw new Error('Indicação não encontrada.');
  const cfg = COMISSAO();
  const percentual = tipo === 'mensalidade' ? cfg.mensalidade : cfg.implantacao;
  if (!(percentual > 0)) throw new Error('Esse tipo de pagamento não gera comissão nas regras atuais.');
  const c = lancar({ parceiroId: ind.parceiro_id, indicacaoId: ind.id, ref: `venda-${ind.id}-${Date.now()}`, descricao: String(descricao || (tipo === 'mensalidade' ? 'Mensalidade' : 'Implantação')).slice(0, 120), base, percentual });
  if (!c) throw new Error('Informe o valor recebido do cliente.');
  if (ind.lead_id) logActivity(ind.tenant_id, ind.lead_id, `Comissão de parceiro lançada: ${brl(c.valor)} (${percentual}% de ${c.descricao}).`, { autor: 'sistema' });
  return c;
}

export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Etapa da indicação mostrada ao parceiro: só a empresa e o andamento, nunca as respostas do diagnóstico. */
export function etapaIndicacao(ind) {
  if (db.prepare("SELECT 1 FROM parceiro_comissoes WHERE indicacao_id = ? AND ref LIKE 'venda-%'").get(ind.id)) return 'Cliente';
  const d = db.prepare("SELECT status FROM diagnostics WHERE tenant_id = ? AND contact_id = ? AND status != 'cancelado' ORDER BY id DESC LIMIT 1").get(ind.tenant_id, ind.contact_id);
  if (d?.status === 'pago') return 'Diagnóstico pago';
  if (d && !/^iniciado/.test(d.status)) return 'Diagnóstico concluído';
  if (d) return 'Diagnóstico iniciado';
  return 'Em conversa';
}

export function dadosPainel(p) {
  const ind = db.prepare('SELECT * FROM parceiro_indicacoes WHERE parceiro_id = ? ORDER BY id DESC').all(p.id)
    .map((i) => ({ ...i, etapa: etapaIndicacao(i) }));
  const com = db.prepare('SELECT c.*, i.empresa FROM parceiro_comissoes c LEFT JOIN parceiro_indicacoes i ON i.id = c.indicacao_id WHERE c.parceiro_id = ? ORDER BY c.id DESC').all(p.id);
  const soma = (st) => com.filter((c) => st.includes(c.status)).reduce((a, c) => a + c.valor, 0);
  return { indicacoes: ind, comissoes: com, aPagar: soma(['a_pagar']), pago: soma(['pago']) };
}
