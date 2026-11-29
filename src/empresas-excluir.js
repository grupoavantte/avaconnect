// Exclusão definitiva de uma empresa cliente (só administrador da plataforma).
import { db } from './db.js';

/**
 * Apaga a empresa e tudo que é dela. Recusa se: nome digitado não confere, é a empresa da própria plataforma
 * (Avantte) ou tem assinatura ativa no Asaas (cancelar a assinatura antes).
 * Retorna { ok: true, nome } ou { erro, status }.
 */
export function excluirEmpresa(id, confirmarNome) {
  const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(id);
  if (!t) return { erro: 'Empresa não encontrada', status: 404 };
  if (String(confirmarNome || '').trim().toLowerCase() !== String(t.nome).trim().toLowerCase())
    return { erro: 'O nome digitado não confere. Nada foi apagado.', status: 400 };
  if (/^avantte/i.test(t.nome)) return { erro: 'A empresa da própria plataforma não pode ser excluída.', status: 409 };
  if (t.asaas_subscription_id && !String(t.asaas_subscription_id).startsWith('teste-'))
    return { erro: 'Esta empresa tem assinatura ativa no Asaas. Cancele a assinatura antes de excluir.', status: 409 };
  try {
    db.exec('BEGIN');
    // Tabelas ligadas à empresa por tenant_id (as com ligação direta apagam em cascata; as demais apagamos aqui).
    const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'tenants'").all()
      .map((x) => x.name).filter((n) => db.prepare(`PRAGMA table_info("${n}")`).all().some((c) => c.name === 'tenant_id'));
    db.prepare('DELETE FROM tenants WHERE id = ?').run(t.id);
    for (const n of tabelas) db.prepare(`DELETE FROM "${n}" WHERE tenant_id = ?`).run(t.id);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    console.error('[empresas] exclusão falhou', t.id, e.message);
    return { erro: 'Não foi possível excluir: ainda há dados ligados a esta empresa. Nada foi apagado.', status: 409 };
  }
  console.log(`[empresas] empresa excluída: id ${t.id} (${t.nome})`);
  return { ok: true, nome: t.nome };
}
