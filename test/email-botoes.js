// Botões dos e-mails (boas-vindas, proposta e qualquer outro): o degradê some em vários programas de e-mail,
// então todo botão com degradê precisa ter também cor de fundo sólida. Nada é enviado de verdade.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ava-botoes-')), 'ava.db');
delete process.env.RESEND_API_KEY;
const { htmlEmailProposta } = await import('../src/vendas.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };

// 1) E-mail da proposta, montado de verdade
const link = 'https://exemplo.test/proposta/xyz789';
const html = htmlEmailProposta(
  { nome: 'Loja Exemplo', nome_assistente: 'AVA' }, { nome: 'Carlos Dias' },
  { numero: 12, itens: JSON.stringify([{ quantidade: 2, unidade: 'un', nome: 'Produto A', total: 100 }]), frete: 0, total: 100, condicao_pagamento: 'À vista', observacoes: '', validade: '2030-01-31' },
  link);
const botao = html.match(/<a href="[^"]*" style="([^"]*)">Ver e aprovar a proposta<\/a>/);
check(!!botao, 'proposta: o botão "Ver e aprovar a proposta" existe');
check(/background-color:\s*#1f6fff/i.test(botao[1]), 'proposta: o botão tem cor de fundo sólida');
check(/(^|;)\s*color:\s*#ffffff/i.test(botao[1]), 'proposta: o texto do botão é branco');
check(html.split(link).length - 1 >= 3, 'proposta: o link aparece no botão e por extenso embaixo');
check(html.includes('Olá, Carlos!') && html.includes('Proposta nº 12'), 'proposta: o resto do e-mail continua igual');

// 2) Vigia: nenhum botão de e-mail (link com style inline) pode ter degradê sem cor sólida
const pasta = new URL('../src/', import.meta.url);
const arquivos = fs.readdirSync(pasta).filter((f) => f.endsWith('.js'));
let botoes = 0;
for (const f of arquivos) {
  const src = fs.readFileSync(new URL(f, pasta), 'utf8');
  for (const m of src.matchAll(/<a [^>]*style="([^"]*linear-gradient[^"]*)"/g)) {
    botoes++;
    check(/background-color:\s*#[0-9a-f]{3,8}/i.test(m[1]), `vigia: botão com degradê em src/${f} também tem cor sólida`);
  }
}
check(botoes >= 3, `vigia: encontrou os botões de e-mail do código (${botoes})`);
try { fs.rmSync(path.dirname(process.env.DB_PATH), { recursive: true, force: true }); } catch {} // no Windows o banco aberto pode impedir a limpeza
console.log(`\n${ok} verificações passaram`);
process.exit(0);
