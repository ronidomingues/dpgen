export const pt = {
  htmlLang: 'pt-BR',
  localeName: 'Português',

  brand: {
    name: 'DPGen',
    expansion: 'Deterministic Password Generator',
    tagline: 'senhas derivadas, não guardadas',
  },

  install: {
    title: 'Instale o DPGen no seu celular',
    body: 'Abre com um toque, funciona offline e ocupa o espaço de um ícone. Sem loja, sem cadastro.',
    action: 'Instalar app',
    how: 'Como instalar',
    later: 'Agora não',
    navAction: 'Instalar',
    android: 'Toque no menu ⋮ do navegador e escolha “Instalar app” (ou “Adicionar à tela inicial”).',
    ios: 'Toque em Compartilhar (o quadrado com a seta) e escolha “Adicionar à Tela de Início”.',
    other: 'Abra o menu do navegador e procure “Instalar” ou “Adicionar à tela inicial”.',
  },

  meta: {
    title: 'DPGen — gerador determinístico de senhas',
    description: 'DPGen (Deterministic Password Generator) gera a mesma senha forte a partir das mesmas entradas, usando Argon2id no seu navegador. Sem cofre, sem servidor, sem armazenamento.',
  },

  topbar: {
    theme: 'Alternar tema',
    lang: 'Alternar idioma',
    source: 'Código-fonte no GitHub',
    spec: 'Especificação',
    menu: 'Mais links',
    strength: 'Força',
    skip: 'Pular para o gerador',
  },

  about: {
    open: 'Sobre',
    title: 'Sobre o DPGen',
    close: 'Fechar',
    licenses: 'Avisos de licença de terceiros (fontes, React, hash-wasm)',
    nav: 'Seções',
    tabs: ['Como funciona', 'Segurança', 'Na prática', 'Perguntas'],
  },

  hero: {
    title: 'A mesma senha,',
    accent: 'toda vez.',
    subtitle: 'Calculada no seu navegador a partir da senha-mestra. Nada é salvo nem enviado.',
  },

  gen: {
    title: 'Gerador',
    subtitle: 'Tudo acontece neste aparelho. Nada é enviado, nada é salvo.',

    master: {
      label: 'Senha-mestra',
      placeholder: 'a única que você decora',
      hint: 'Escolha algo longo e único. Se ela vazar, todas as senhas derivadas vazam junto.',
      show: 'Mostrar senha-mestra',
      hide: 'Ocultar senha-mestra',
    },

    meter: {
      title: 'Força da senha',
      bits: (bits: number) => `${Math.round(bits)} bits de entropia`,
      levels: {
        weak: 'Fraca',
        fair: 'Razoável',
        good: 'Forte',
        excellent: 'Excelente',
      },
      scaleLabel: 'Escala de 0 a 128 bits',
      crack: {
        lead: 'Tempo médio para um atacante acertar:',
        instant: 'menos de 1 segundo',
        seconds: (n: string) => (n === '1' ? `1 segundo` : `${n} segundos`),
        minutes: (n: string) => (n === '1' ? `1 minuto` : `${n} minutos`),
        hours: (n: string) => (n === '1' ? `1 hora` : `${n} horas`),
        days: (n: string) => (n === '1' ? `1 dia` : `${n} dias`),
        years: (n: string) => (n === '1' ? `1 ano` : `${n} anos`),
        universe: 'mais que a idade do universo',
        assumption: 'a 1 trilhão de tentativas por segundo',
      },
      quantum: (bits: string) =>
        `Contra um computador quântico ideal (Grover): cerca de ${bits} bits. Cenário ainda fora de alcance; veja abaixo.`,
      tip: (length: number, level: string) =>
        `Para chegar a “${level}”, use pelo menos ${length} caracteres.`,
      tipImpossible: 'Mesmo no comprimento máximo, este formato não chega a “Forte”. Habilite mais tipos de caracteres.',
      dialogNote: 'Calculado para o formato escolhido no gerador: mude o formato e a força muda.',
      toast: { note: 'a mestra também conta', lead: 'Sua senha é', details: 'Ver detalhes', close: 'Fechar aviso' },
      whatIs: 'O que é entropia?',
      explain: {
        intro:
          'Entropia mede o quanto uma senha é imprevisível, em bits. Cada bit a mais dobra o número de combinações que um atacante teria de testar: 40 bits são cerca de 1 trilhão de possibilidades, e 80 bits são 1 trilhão de vezes mais que isso.',
        calc: (perChar: string | null) =>
          `Aqui a conta usa o formato que você escolheu: o comprimento, os tipos de caracteres permitidos e a regra de ter ao menos um de cada tipo.${perChar ? ` Cada caractere a mais soma cerca de ${perChar} bits: aumentar o comprimento vale mais que trocar de símbolos.` : ''}`,
        scaleTitle: 'Como ler a escala',
        scale: [
          { range: 'Abaixo de 60 bits', name: 'Fraca', text: 'Pode cair num ataque dedicado. Serve, no máximo, para PINs e travas de uso local.' },
          { range: '60 a 79 bits', name: 'Razoável', text: 'Aguenta ataques comuns, mas não o de quem tem muito hardware.' },
          { range: '80 a 109 bits', name: 'Forte', text: 'Adequada para a maioria das contas, inclusive e-mail e banco.' },
          { range: '110 bits ou mais', name: 'Excelente', text: 'Além de qualquer ataque de força bruta conhecido. Para o que não pode vazar.' },
        ],
        quantumTitle: 'E os computadores quânticos?',
        quantum:
          'O DPGen só usa Argon2id e SHA-256, que resistem a eles. O único ganho quântico conhecido contra isso (algoritmo de Grover) corta os bits pela metade, e na prática é bem menor: cada palpite exigiria rodar o Argon2id (64 MiB) dentro de um circuito quântico, e esse ataque não se paraleliza bem. Hoje isso não é viável. Para o que precisa durar décadas, use o formato Longa (32 caracteres, mais de 200 bits) e uma senha-mestra longa.',
        limitsTitle: 'O que ela não diz',
        limits: [
          'Ela mede a senha gerada, não a sua senha-mestra. A segurança real das suas contas é a do elo mais fraco: com uma mestra fraca, quem descobrir uma senha gerada pode tentar adivinhar a mestra. O Argon2id encarece cada tentativa, mas não transforma uma mestra fraca em forte.',
          'Ela também não protege contra phishing, vírus no aparelho nem sites que guardam senhas de forma insegura.',
          'O tempo estimado supõe 1 trilhão de tentativas por segundo e que o atacante acerta, em média, na metade das possibilidades. É uma comparação, e não uma garantia: sites bem feitos limitam tentativas, e o hardware melhora com os anos.',
        ],
      },
    },

    linkInvalid: 'Este link de receita é inválido e foi ignorado. Peça um link novo a quem o enviou.',

    linkReplaced: (service: string) =>
      `Um link alterou o serviço para “${service}” e o formato. Confira os campos antes de gerar.`,

    linkWarning: 'Estas configurações vieram de um link e geram uma senha mais fraca que a padrão (curta ou com o perfil Rápido). Confira antes de usá-la numa conta importante.',

    fingerprint: {
      label: 'Impressão digital',
      check: 'Conferir a senha-mestra',
      hint: 'O escudo confere se você digitou a mestra certa.',
      privacy: 'Não fotografe nem compartilhe esta marca.',
    },

    service: {
      label: 'Serviço',
      placeholder: 'github.com',
      hint: 'Domínio ou nome do site. Maiúsculas e espaços são ignorados.',
    },

    login: {
      label: 'Login',
      placeholder: 'seu.usuario@exemplo.com',
      hint: 'Usuário ou e-mail da conta. Pode ficar vazio, mas então precisa ficar vazio sempre.',
    },

    counter: {
      label: 'Versão',
      hint: 'Aumente em 1 para trocar a senha deste serviço sem mudar a mestra.',
      decrease: 'Diminuir versão',
      increase: 'Aumentar versão',
    },

    preset: {
      label: 'Formato',
      custom: 'Personalizado',
      options: {
        compat: 'Compatível',
        standard: 'Padrão',
        long: 'Longa',
        pin: 'PIN',
        lowercase: 'Só letras',
      },
      descriptions: {
        compat: '12 caracteres, sem símbolos — para sites exigentes',
        standard: '16 caracteres com símbolos — bom para quase tudo',
        long: '32 caracteres — para o que não pode vazar',
        pin: '6 dígitos — cadeados, cartões, telas de bloqueio',
        lowercase: '20 letras minúsculas — fácil de digitar na TV',
      },
    },

    advanced: {
      show: 'Opções avançadas',
      hide: 'Ocultar opções avançadas',
      warning:
        'Qualquer mudança aqui gera uma senha completamente diferente. Anote o que escolheu.',
    },

    length: { label: 'Comprimento', unit: (n: number) => `${n} caracteres` },

    classes: {
      label: 'Caracteres permitidos',
      lower: 'Minúsculas',
      upper: 'Maiúsculas',
      digits: 'Números',
      symbols: 'Símbolos',
      atLeastOne: 'Selecione pelo menos um conjunto.',
    },

    symbolSet: {
      label: 'Conjunto de símbolos',
      limited: 'Limitado',
      safe: 'Seguro',
      extended: 'Estendido',
      limitedHint: '! # $ & ? @ — só estes seis, para sites que aceitam poucos especiais',
      safeHint: '!#$%&()*+,-./:;<=>?@[]^_{|}~ — aceito por praticamente todo site',
      extendedHint: 'inclui aspas, crase, barra invertida e espaço — alguns sites rejeitam',
    },

    ambiguous: {
      label: 'Evitar caracteres ambíguos',
      hint: 'Remove O 0 o I l 1 | — útil quando você precisa ler ou ditar a senha.',
    },

    cost: {
      label: 'Custo de derivação',
      fast: 'Rápido',
      balanced: 'Equilibrado',
      high: 'Alto',
      hints: {
        fast: '32 MiB · 2 passagens — aparelhos antigos',
        balanced: '64 MiB · 3 passagens — recomendado',
        high: '256 MiB · 4 passagens — pode falhar em celulares',
      },
    },

    submit: 'Gerar senha',
    working: 'Derivando…',
    workingNote: 'O cálculo é lento de propósito: é isso que trava quem tenta adivinhar.',
    clear: 'Limpar tudo',

    validation: {
      masterRequired: 'Informe a senha-mestra.',
      serviceRequired: 'Informe o serviço.',
    },

    error: {
      title: 'Não foi possível gerar',
      memory:
        'Seu navegador não conseguiu reservar a memória do perfil escolhido. Tente o perfil Equilibrado ou Rápido — lembrando que isso muda a senha gerada.',
      wasm:
        'O módulo WebAssembly do Argon2id não carregou. Recarregue a página; se persistir, seu navegador pode estar bloqueando WebAssembly.',
      input: 'Alguma entrada está fora do permitido.',
      unknown: 'Erro inesperado durante a derivação.',
    },

    result: {
      title: 'Sua senha',
      reveal: 'Revelar senha',
      hide: 'Ocultar senha',
      copy: 'Copiar',
      copied: 'Copiada!',
      copyFailed: 'Não consegui copiar — selecione e copie manualmente.',
      clipboardNote:
        'Tentamos limpar a área de transferência em 30 segundos — nem todo navegador permite.',
      elapsed: (ms: number) => `derivada em ${(ms / 1000).toFixed(1)} s`,
      recipe: 'Copiar link com os parâmetros',
      recipeCopied: 'Link copiado!',
      recipeNote:
        'O link guarda formato, versão e serviço — nunca a senha-mestra. Ele revela quais serviços você usa, então guarde-o em lugar privado.',
      stale: 'Os parâmetros mudaram. Gere de novo para ver a senha correspondente.',
    },
  },

  how: {
    title: 'Como funciona',
    subtitle:
      'Três entradas entram, uma senha sai. Sempre a mesma — e nada precisa ser guardado no caminho.',
    steps: [
      {
        title: 'Você informa o que só você sabe',
        body: 'A senha-mestra é o único segredo. Serviço, login e versão são dados públicos que apenas identificam a conta.',
      },
      {
        title: 'O navegador deriva a chave',
        body: 'Serviço, login, versão e formato viram um salt (SHA-256). Argon2id combina esse salt com a senha-mestra gastando 64 MiB de memória e produz 128 bytes.',
      },
      {
        title: 'Os bytes viram uma senha',
        body: 'Os 128 bytes são lidos como um número gigante e convertidos para o alfabeto que você escolheu, garantindo ao menos um caractere de cada tipo exigido.',
      },
    ],
    diagram: {
      title: 'Fluxo da derivação',
      master: 'senha-mestra',
      secret: 'segredo',
      public: 'público',
      service: 'serviço + login + versão + formato',
      sha: 'SHA-256',
      salt: 'salt (32 bytes)',
      argon: 'Argon2id',
      argonParams: '64 MiB · 3 passagens',
      key: '128 bytes',
      map: 'mapeamento',
      password: 'senha',
      caption:
        'Nenhuma seta sai do seu aparelho. Todo o diagrama acontece dentro da aba do navegador.',
    },
  },

  sec: {
    title: 'O que isso protege — e o que não protege',
    subtitle:
      'Nenhuma ferramenta de segurança é honesta se só lista as próprias virtudes.',
    protectsTitle: 'Protege você de',
    protects: [
      {
        title: 'Vazamento de cofre',
        body: 'Não existe arquivo de senhas para vazar, nem backup para perder, nem sincronização para interceptar.',
      },
      {
        title: 'Reuso de senha',
        body: 'Cada serviço recebe uma senha independente. Um vazamento no site A não diz nada sobre o site B.',
      },
      {
        title: 'Força bruta em GPU',
        body: 'Argon2id exige 64 MiB por tentativa. Isso derruba o paralelismo massivo que quebra hashes rápidos.',
      },
      {
        title: 'Dependência de nós',
        body: 'O algoritmo está documentado e tem implementação de referência em 200 linhas. Se este site sumir, suas senhas continuam recuperáveis.',
      },
    ],
    limitsTitle: 'Não protege você de',
    limits: [
      {
        title: 'Senha-mestra fraca',
        body: 'Argon2id encarece cada palpite, mas não salva uma mestra que está numa lista de senhas vazadas. Use uma frase longa e única.',
      },
      {
        title: 'Aparelho comprometido',
        body: 'Keylogger, malware ou extensão maliciosa leem a mestra enquanto você digita. Derivação nenhuma resolve isso.',
      },
      {
        title: 'Esquecer os parâmetros',
        body: 'Mudou o comprimento ou a versão e não anotou? A senha muda. Anote a receita ou use sempre o formato padrão.',
      },
      {
        title: 'Sites que forçam troca',
        body: 'Alguns exigem trocar a senha periodicamente. Use o campo Versão — mas lembre-se de qual número está valendo.',
      },
    ],
  },

  compat: {
    title: 'Na prática',
    subtitle: 'Dicas para o mundo real, onde os formulários nem sempre colaboram.',
    tips: [
      {
        title: 'O site recusou a senha',
        body: 'Use o formato Compatível: 12 caracteres, sem símbolos e sem caracteres ambíguos passa em quase todo validador teimoso.',
      },
      {
        title: 'Precisa trocar a senha',
        body: 'Aumente a Versão de 1 para 2. A senha muda por completo e você não precisa mexer na senha-mestra.',
      },
      {
        title: 'Vai digitar na TV ou no console',
        body: 'O formato Só letras gera 20 minúsculas: ainda são ~94 bits de entropia, mas sem caçar símbolos no teclado virtual.',
      },
      {
        title: 'Sem internet',
        body: 'Depois da primeira visita, a página funciona offline. Instale como aplicativo e ela fica disponível em modo avião.',
      },
      {
        title: 'Migrando aos poucos',
        body: 'Não troque tudo de uma vez. Comece pelas contas críticas — e-mail e banco — e vá convertendo as demais conforme usar.',
      },
      {
        title: 'Guarde a receita, não a senha',
        body: 'Anote serviço, login, versão e formato num papel ou nota. Nada disso é secreto, e é o suficiente para regerar tudo.',
      },
      {
        title: 'Precisa durar décadas?',
        body: 'Use o formato Longa (32 caracteres, mais de 200 bits) e uma senha-mestra longa. Isso cobre também o cenário, ainda distante, de computadores quânticos.',
      },
    ],
  },

  faq: {
    title: 'Perguntas frequentes',
    items: [
      {
        q: 'Se eu esquecer a senha-mestra, o que acontece?',
        a: 'Você perde o acesso a todas as senhas derivadas, e não há recuperação — não existe servidor nem cópia. Essa é a contrapartida direta de não guardar nada. Escolha uma frase memorável e, se fizer sentido para você, guarde uma cópia física em local seguro.',
      },
      {
        q: 'Isso é mais seguro que um gerenciador de senhas tradicional?',
        a: 'É um compromisso diferente, não estritamente melhor. Você troca o risco de vazamento do cofre pela exigência de lembrar os parâmetros e pela impossibilidade de trocar uma senha isolada sem usar o campo Versão. Gerenciadores tradicionais também guardam metadados úteis, como perguntas de segurança e códigos de recuperação, que este método não cobre.',
      },
      {
        q: 'Alguma coisa é enviada para um servidor?',
        a: 'Não. A página é um arquivo estático servido pelo GitHub Pages e não faz nenhuma requisição depois de carregar — sem analytics, sem CDN, sem fontes externas. Você pode conferir na aba Rede do navegador, ou desligar a internet e usar mesmo assim.',
      },
      {
        q: 'Por que o botão demora um ou dois segundos?',
        a: 'A lentidão é o recurso de segurança. Argon2id gasta 64 MiB de memória e três passagens para cada derivação. Para você é uma vez; para quem tenta adivinhar sua mestra, é esse custo multiplicado por bilhões de tentativas.',
      },
      {
        q: 'Posso usar em vários aparelhos?',
        a: 'Sim, e é justamente a graça: o mesmo algoritmo com as mesmas entradas produz a mesma senha no celular, no notebook e no navegador de um terceiro. Não há nada para sincronizar.',
      },
      {
        q: 'Por que a senha muda quando eu mexo no comprimento?',
        a: 'O formato entra no salt de propósito. Assim, variantes da mesma conta ficam matematicamente independentes: quem obtiver a versão de 12 caracteres não ganha nenhuma pista sobre a de 32.',
      },
      {
        q: 'Como sei que o código faz o que promete?',
        a: 'Todo o núcleo criptográfico cabe em cinco arquivos pequenos, a especificação está escrita em português e existe uma implementação de referência em Node com zero dependências. A suíte de testes compara as duas implementações caractere a caractere.',
      },
      {
        q: 'Para que serve o escudo ao lado da senha-mestra?',
        a: 'Ele confere a sua mestra. Se você digitar errado, o DPGen não avisa: gera, em silêncio, outra senha, e você só descobre no login. Ao tocar no escudo, aparecem por 10 segundos três símbolos derivados só da sua mestra; se forem os de sempre, você digitou certo. Eles só aparecem quando você pede, custam o mesmo que testar um palpite de senha no perfil padrão e expõem 24 bits da mestra completa — por isso não devem ser fotografados nem compartilhados.',
      },
      {
        q: 'O DPGen resiste a computadores quânticos?',
        a: 'No que depende dele, sim. O DPGen não usa criptografia de chave pública (a que o algoritmo de Shor quebra): só Argon2id e SHA-256. Contra o algoritmo de Grover, uma senha de 104 bits equivale, no pior caso teórico, a cerca de 52 bits, mas esse ataque não se paraleliza bem e exigiria rodar o Argon2id num circuito quântico, o que hoje é inviável. O elo mais fraco continua sendo a sua senha-mestra. Para o que precisa durar décadas, use o formato Longa. A conexão com o site e as assinaturas do projeto dependem de padrões externos que ainda estão migrando para algoritmos pós-quânticos; o SECURITY.md acompanha isso.',
      },
    ],
  },

  footer: {
    spec: 'Especificação do algoritmo',
    code: 'Código-fonte',
    reference: 'Implementação de referência',
    license: 'Licença MIT',
    disclaimer:
      'Ferramenta livre, fornecida como está, sem garantias. Revise o código antes de confiar suas contas a ela.',
    version: 'App',
    algorithm: 'Algoritmo',
    role: 'Dev',
    by: 'por Andrada\'s Dev',
    offline: 'Funciona offline',
  },
}

/**
 * O dicionário em português é a fonte de verdade: o inglês precisa satisfazer
 * exatamente esta forma, então uma chave nova quebra o build até ser traduzida.
 */
export type Dictionary = typeof pt
