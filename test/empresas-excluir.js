// Teste da exclusão de empresa (sem servidor, banco temporário, dados fictícios).
process.env.DB_PATH = `/tmp/ava-excluir-${Date.now()}.db`;
process.env.ANTHROPIC_API_KEY = 'teste';
const { db } = await import('../src/db.js');
await import('../src/vendas.js');
await import('../src/cadastro.js');
const { criarAgente } = await import('../src/agents.js');
const { excluirEmpresa } = await import('../src/empresas-excluir.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };

const novo = (nome, extra = '') => db.prepare(`INSERT INTO tenants (nome, plano, painel_token ${extra ? ', asaas_subscription_id' : ''}) VALUES (?, 'profissional', ? ${extra ? ', ?' : ''})`)
  .run(...[nome, 'tk' + nome, extra].filter((x) => x !== '')).lastInsertRowid;
const a = novo('Clínica Exemplo');
const b = novo('Outra Empresa');
for (const t of [a, b]) {
  criarAgente(t, { modelo: 'recepcao', nome: 'AVA' });
  const c = db.prepare("INSERT INTO contacts (tenant_id, telefone, nome) VALUES (?, '5511900000000', 'Ana')").run(t).lastInsertRowid;
  const v = db.prepare("INSERT INTO conversations (tenant_id, contact_id, canal) VALUES (?, ?, 'whatsapp')").run(t, c).lastInsertRowid;
  db.prepare("INSERT INTO messages (conversation_id, autor, conteudo) VALUES (?, 'cliente', 'oi')").run(v);
}
const contar = (t) => db.prepare('SELECT (SELECT COUNT(*) FROM contacts WHERE tenant_id = ?) c, (SELECT COUNT(*) FROM conversations WHERE tenant_id = ?) v').get(t, t);

check(excluirEmpresa(a, 'nome errado').status === 400 && contar(a).c === 1, 'nome digitado errado: nada é apagado');
check(excluirEmpresa(99999, 'x').status === 404, 'empresa inexistente: 404');
const av = novo('Avantte Teste');
check(excluirEmpresa(av, 'Avantte Teste').status === 409, 'empresa da plataforma (Avantte) não pode ser excluída');
const comAss = novo('Empresa Com Assinatura', 'sub_123');
check(excluirEmpresa(comAss, 'Empresa Com Assinatura').status === 409 && db.prepare('SELECT 1 FROM tenants WHERE id = ?').get(comAss), 'assinatura ativa no Asaas: recusa');
const r = excluirEmpresa(a, '  clínica exemplo ');
check(r.ok === true, 'nome certo (sem diferenciar maiúsculas): exclui');
check(!db.prepare('SELECT 1 FROM tenants WHERE id = ?').get(a), 'empresa sumiu');
check(contar(a).c === 0 && contar(a).v === 0, 'contatos e conversas da empresa sumiram');
check(db.prepare('SELECT COUNT(*) n FROM agents WHERE tenant_id = ?').get(a).n === 0, 'agentes da empresa sumiram');
check(db.prepare('SELECT 1 FROM tenants WHERE id = ?').get(b) && contar(b).c === 1 && contar(b).v === 1, 'outra empresa continua intacta');
const sub = novo('Empresa Teste Gratis', 'teste-abc');
check(excluirEmpresa(sub, 'Empresa Teste Gratis').ok === true, 'assinatura de teste (teste-…) não impede excluir');
console.log(`${ok} verificações da exclusão de empresa passaram.`);
