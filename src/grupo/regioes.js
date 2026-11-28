// Landing pages regionais. Atendimento online em todo o Brasil; endereço na Faria Lima com reuniões agendadas.
// O texto fala do perfil econômico da região em termos gerais e não inventa endereço local.

const comum = (cidade) => [
  ['Diagnóstico online', `Empresas de ${cidade} fazem o diagnóstico conversando com a AVA, sem deslocamento.`],
  ['Consultoria remota com encontros quando faz sentido', 'Reuniões por vídeo e visitas programadas nas etapas de implantação.'],
  ['Tecnologia na nuvem', 'AVA Talk, AVA Manager e AVA Ponto funcionam de qualquer lugar do país.'],
];

export const REGIOES = [
  { slug: 'sao-paulo', cidade: 'São Paulo', uf: 'SP', perfil: 'A maior concentração de empresas de serviços, comércio e indústria do país, com concorrência alta e cliente que espera resposta imediata.',
    foco: 'O Grupo Avantte tem endereço na Av. Brigadeiro Faria Lima, com reuniões presenciais agendadas para empresas da capital e da Grande São Paulo.' },
  { slug: 'campinas', cidade: 'Campinas', uf: 'SP', perfil: 'Polo de tecnologia e indústria do interior paulista, com muitas empresas de médio porte em crescimento.',
    foco: 'Indústrias e empresas de serviços da região usam a consultoria para organizar a gestão e a IA para atender e vender mais.' },
  { slug: 'ribeirao-preto', cidade: 'Ribeirão Preto', uf: 'SP', perfil: 'Centro de comércio, saúde e serviços ligado ao agronegócio do interior paulista.',
    foco: 'Revendas, clínicas e comércio da região ganham atendimento 24 horas e gestão organizada.' },
  { slug: 'sorocaba', cidade: 'Sorocaba', uf: 'SP', perfil: 'Região industrial forte, com cadeia de fornecedores e serviços em volta das fábricas.',
    foco: 'Indústrias e fornecedores locais usam a AVA para orçar mais rápido e controlar o ponto da produção.' },
  { slug: 'sao-jose-dos-campos', cidade: 'São José dos Campos', uf: 'SP', perfil: 'Polo industrial e tecnológico do Vale do Paraíba.',
    foco: 'Empresas de serviços técnicos e indústria encontram aqui consultoria de gestão e tecnologia própria.' },
  { slug: 'rio-de-janeiro', cidade: 'Rio de Janeiro', uf: 'RJ', perfil: 'Economia puxada por serviços, comércio, turismo e cadeias de energia.',
    foco: 'Empresas de serviços e comércio do Rio usam a IA para atender o volume de mensagens e a consultoria para organizar a operação.' },
  { slug: 'belo-horizonte', cidade: 'Belo Horizonte', uf: 'MG', perfil: 'Capital com comércio e serviços fortes e um ecossistema ativo de empresas de tecnologia.',
    foco: 'PMEs mineiras usam o diagnóstico para saber onde a tecnologia paga a conta primeiro.' },
  { slug: 'curitiba', cidade: 'Curitiba', uf: 'PR', perfil: 'Capital com indústria, serviços e uma cultura de gestão organizada.',
    foco: 'Empresas da região usam o AVA Manager e a consultoria para profissionalizar processos e indicadores.' },
  { slug: 'porto-alegre', cidade: 'Porto Alegre', uf: 'RS', perfil: 'Centro de serviços, comércio e indústria do Sul.',
    foco: 'Comércio e serviços gaúchos usam a IA para atender e vender pelo WhatsApp.' },
  { slug: 'goiania', cidade: 'Goiânia', uf: 'GO', perfil: 'Capital do Centro-Oeste com comércio forte e ligação direta com o agronegócio.',
    foco: 'Distribuidoras, comércio e empresas ligadas ao agro ganham atendimento que acompanha os picos de demanda.' },
].map((r) => ({
  ...r,
  nome: r.cidade,
  t: `Consultoria empresarial e IA em ${r.cidade} | Grupo Avantte`,
  h1: `Consultoria empresarial e inteligência artificial em ${r.cidade}`,
  sub: `${r.perfil} ${r.foco}`,
  dores: ['Gestão que não acompanhou o crescimento', 'Atendimento que não dá conta das mensagens', 'Equipe ocupada com tarefas repetitivas'],
  passos: comum(r.cidade),
  p: ['consultoria', 'talk', 'manager', 'ponto'],
  faq: [[`Vocês atendem empresas de ${r.cidade}?`, `Sim. O atendimento é online para todo o Brasil${r.slug === 'sao-paulo' ? ', com reuniões presenciais agendadas' : ', com visitas programadas quando a implantação pede'}.`],
    ['O AVA Ponto precisa de instalação?', 'Sim, o totem de reconhecimento facial é instalado na empresa; combinamos a entrega e a configuração.']],
}));
