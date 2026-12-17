import type { Dictionary } from './pt'

export const en: Dictionary = {
  htmlLang: 'en',
  localeName: 'English',

  brand: {
    name: 'DPGen',
    expansion: 'Deterministic Password Generator',
    tagline: 'passwords derived, never stored',
  },

  install: {
    title: 'Install DPGen on your phone',
    body: 'Opens with one tap, works offline and takes the room of an icon. No store, no sign-up.',
    action: 'Install app',
    how: 'How to install',
    later: 'Not now',
    navAction: 'Install',
    android: 'Tap the browser menu ⋮ and choose “Install app” (or “Add to Home screen”).',
    ios: 'Tap Share (the square with an arrow) and choose “Add to Home Screen”.',
    other: 'Open the browser menu and look for “Install” or “Add to Home screen”.',
  },

  meta: {
    title: 'DPGen — deterministic password generator',
    description: 'DPGen (Deterministic Password Generator) produces the same strong password from the same inputs, using Argon2id in your browser. No vault, no server, no storage.',
  },

  topbar: {
    theme: 'Toggle theme',
    lang: 'Toggle language',
    source: 'Source code on GitHub',
    spec: 'Specification',
    menu: 'More links',
    strength: 'Strength',
    skip: 'Skip to the generator',
  },

  about: {
    open: 'About',
    title: 'About DPGen',
    close: 'Close',
    licenses: 'Third-party license notices (fonts, React, hash-wasm)',
    nav: 'Sections',
    tabs: ['How it works', 'Security', 'In practice', 'FAQ'],
  },

  hero: {
    title: 'The same password,',
    accent: 'every time.',
    subtitle: 'Computed in your browser from your master password. Nothing is saved or sent.',
  },

  gen: {
    title: 'Generator',
    subtitle: 'Everything happens on this device. Nothing is sent, nothing is saved.',

    master: {
      label: 'Master password',
      placeholder: 'the one you remember',
      hint: 'Pick something long and unique. If it leaks, every derived password leaks with it.',
      show: 'Show master password',
      hide: 'Hide master password',
    },

    meter: {
      title: 'Password strength',
      bits: (bits: number) => `${Math.round(bits)} bits of entropy`,
      levels: {
        weak: 'Weak',
        fair: 'Fair',
        good: 'Strong',
        excellent: 'Excellent',
      },
      scaleLabel: 'Scale from 0 to 128 bits',
      crack: {
        lead: 'Average time for an attacker to succeed:',
        instant: 'less than 1 second',
        seconds: (n: string) => (n === '1' ? `1 second` : `${n} seconds`),
        minutes: (n: string) => (n === '1' ? `1 minute` : `${n} minutes`),
        hours: (n: string) => (n === '1' ? `1 hour` : `${n} hours`),
        days: (n: string) => (n === '1' ? `1 day` : `${n} days`),
        years: (n: string) => (n === '1' ? `1 year` : `${n} years`),
        universe: 'longer than the age of the universe',
        assumption: 'at 1 trillion guesses per second',
      },
      quantum: (bits: string) =>
        `Against an ideal quantum computer (Grover): about ${bits} bits. A scenario still out of reach; see below.`,
      tip: (length: number, level: string) =>
        `To reach “${level}”, use at least ${length} characters.`,
      tipImpossible: 'Even at the maximum length, this format does not reach “Strong”. Enable more character types.',
      dialogNote: 'Calculated for the format chosen in the generator: change the format and the strength changes.',
      toast: { note: 'your master counts too', lead: 'Your password is', details: 'See details', close: 'Dismiss' },
      whatIs: 'What is entropy?',
      explain: {
        intro:
          'Entropy measures how unpredictable a password is, in bits. Each extra bit doubles the number of combinations an attacker would have to try: 40 bits is about 1 trillion possibilities, and 80 bits is 1 trillion times more than that.',
        calc: (perChar: string | null) =>
          `Here it is computed from the format you chose: the length, the allowed character types and the rule of having at least one of each type.${perChar ? ` Each extra character adds about ${perChar} bits: a longer password is worth more than swapping symbols.` : ''}`,
        scaleTitle: 'How to read the scale',
        scale: [
          { range: 'Below 60 bits', name: 'Weak', text: 'Can fall to a dedicated attack. At most good for PINs and local-only locks.' },
          { range: '60 to 79 bits', name: 'Fair', text: 'Withstands common attacks, but not one with a lot of hardware.' },
          { range: '80 to 109 bits', name: 'Strong', text: 'Suitable for most accounts, including email and banking.' },
          { range: '110 bits or more', name: 'Excellent', text: 'Beyond any known brute-force attack. For what must not leak.' },
        ],
        quantumTitle: 'What about quantum computers?',
        quantum:
          'DPGen only uses Argon2id and SHA-256, which resist them. The only known quantum gain against these (Grover\'s algorithm) halves the bits, and in practice it is much smaller: each guess would need to run Argon2id (64 MiB) inside a quantum circuit, and this attack does not parallelize well. Today that is not feasible. For anything that must last decades, use the Long format (32 characters, over 200 bits) and a long master password.',
        limitsTitle: 'What it does not tell you',
        limits: [
          'It measures the generated password, not your master password. The real security of your accounts is that of the weakest link: with a weak master, someone who discovers one generated password can try to guess the master. Argon2id makes each guess more expensive, but does not turn a weak master into a strong one.',
          'It also does not protect against phishing, malware on your device, or sites that store passwords insecurely.',
          'The estimated time assumes 1 trillion guesses per second and that the attacker succeeds, on average, halfway through the possibilities. It is a comparison, not a guarantee: well-built sites limit attempts, and hardware improves over the years.',
        ],
      },
    },

    linkInvalid: 'This recipe link is invalid and was ignored. Ask whoever sent it for a new one.',

    linkReplaced: (service: string) =>
      `A link changed the service to “${service}” and the format. Check the fields before generating.`,

    linkWarning: 'These settings came from a link and produce a weaker password than the default (short, or with the Fast profile). Check them before using it on an important account.',

    fingerprint: {
      label: 'Fingerprint',
      check: 'Check the master password',
      hint: 'The shield checks that you typed your master correctly.',
      privacy: 'Do not photograph or share this mark.',
    },

    service: {
      label: 'Service',
      placeholder: 'github.com',
      hint: 'Domain or site name. Case and surrounding spaces are ignored.',
    },

    login: {
      label: 'Login',
      placeholder: 'your.user@example.com',
      hint: 'Account username or email. It may stay empty — but then it must stay empty forever.',
    },

    counter: {
      label: 'Version',
      hint: 'Bump it by 1 to rotate this service’s password without changing your master.',
      decrease: 'Decrease version',
      increase: 'Increase version',
    },

    preset: {
      label: 'Format',
      custom: 'Custom',
      options: {
        compat: 'Compatible',
        standard: 'Standard',
        long: 'Long',
        pin: 'PIN',
        lowercase: 'Letters only',
      },
      descriptions: {
        compat: '12 characters, no symbols — for picky sites',
        standard: '16 characters with symbols — good for almost everything',
        long: '32 characters — for what must not leak',
        pin: '6 digits — padlocks, cards, lock screens',
        lowercase: '20 lowercase letters — easy to type on a TV',
      },
    },

    advanced: {
      show: 'Advanced options',
      hide: 'Hide advanced options',
      warning:
        'Any change here produces a completely different password. Write down what you picked.',
    },

    length: { label: 'Length', unit: (n: number) => `${n} characters` },

    classes: {
      label: 'Allowed characters',
      lower: 'Lowercase',
      upper: 'Uppercase',
      digits: 'Digits',
      symbols: 'Symbols',
      atLeastOne: 'Select at least one set.',
    },

    symbolSet: {
      label: 'Symbol set',
      limited: 'Limited',
      safe: 'Safe',
      extended: 'Extended',
      limitedHint: '! # $ & ? @ — only these six, for sites that accept few special characters',
      safeHint: '!#$%&()*+,-./:;<=>?@[]^_{|}~ — accepted by virtually every site',
      extendedHint: 'adds quotes, backtick, backslash and space — some sites reject these',
    },

    ambiguous: {
      label: 'Avoid ambiguous characters',
      hint: 'Removes O 0 o I l 1 | — useful when you have to read or dictate the password.',
    },

    cost: {
      label: 'Derivation cost',
      fast: 'Fast',
      balanced: 'Balanced',
      high: 'High',
      hints: {
        fast: '32 MiB · 2 passes — older devices',
        balanced: '64 MiB · 3 passes — recommended',
        high: '256 MiB · 4 passes — may fail on phones',
      },
    },

    submit: 'Generate password',
    working: 'Deriving…',
    workingNote: 'The delay is deliberate: it is what stalls anyone trying to guess.',
    clear: 'Clear everything',

    validation: {
      masterRequired: 'Enter your master password.',
      serviceRequired: 'Enter the service.',
    },

    error: {
      title: 'Could not generate',
      memory:
        'Your browser could not reserve the memory this cost profile needs. Try Balanced or Fast — keeping in mind that this changes the generated password.',
      wasm:
        'The Argon2id WebAssembly module failed to load. Reload the page; if it persists, your browser may be blocking WebAssembly.',
      input: 'One of the inputs is out of range.',
      unknown: 'Unexpected error during derivation.',
    },

    result: {
      title: 'Your password',
      reveal: 'Reveal password',
      hide: 'Hide password',
      copy: 'Copy',
      copied: 'Copied!',
      copyFailed: 'Could not copy — select and copy it manually.',
      clipboardNote:
        'We try to clear the clipboard after 30 seconds — not every browser allows it.',
      elapsed: (ms: number) => `derived in ${(ms / 1000).toFixed(1)} s`,
      recipe: 'Copy link with these parameters',
      recipeCopied: 'Link copied!',
      recipeNote:
        'The link carries format, version and service — never your master password. It does reveal which services you use, so keep it somewhere private.',
      stale: 'Parameters changed. Generate again to see the matching password.',
    },
  },

  how: {
    title: 'How it works',
    subtitle:
      'Three inputs go in, one password comes out. Always the same — and nothing has to be stored along the way.',
    steps: [
      {
        title: 'You provide what only you know',
        body: 'The master password is the only secret. Service, login and version are public data that merely identify the account.',
      },
      {
        title: 'The browser derives a key',
        body: 'Service, login, version and format become a salt (SHA-256). Argon2id mixes that salt with your master password, spending 64 MiB of memory, and produces 128 bytes.',
      },
      {
        title: 'The bytes become a password',
        body: 'Those 128 bytes are read as one huge integer and converted into the alphabet you chose, guaranteeing at least one character of each required type.',
      },
    ],
    diagram: {
      title: 'Derivation flow',
      master: 'master password',
      secret: 'secret',
      public: 'public',
      service: 'service + login + version + format',
      sha: 'SHA-256',
      salt: 'salt (32 bytes)',
      argon: 'Argon2id',
      argonParams: '64 MiB · 3 passes',
      key: '128 bytes',
      map: 'mapping',
      password: 'password',
      caption:
        'No arrow leaves your device. The whole diagram happens inside this browser tab.',
    },
  },

  sec: {
    title: 'What this protects — and what it does not',
    subtitle: 'No security tool is honest if it only lists its own virtues.',
    protectsTitle: 'Protects you from',
    protects: [
      {
        title: 'Vault breaches',
        body: 'There is no password file to leak, no backup to lose, no sync to intercept.',
      },
      {
        title: 'Password reuse',
        body: 'Every service gets an independent password. A breach at site A says nothing about site B.',
      },
      {
        title: 'GPU brute force',
        body: 'Argon2id demands 64 MiB per attempt, which wrecks the massive parallelism that shreds fast hashes.',
      },
      {
        title: 'Depending on us',
        body: 'The algorithm is documented and has a 200-line reference implementation. If this site disappears, your passwords remain recoverable.',
      },
    ],
    limitsTitle: 'Does not protect you from',
    limits: [
      {
        title: 'A weak master password',
        body: 'Argon2id makes each guess expensive, but it cannot save a master that already sits in a breach list. Use a long, unique phrase.',
      },
      {
        title: 'A compromised device',
        body: 'A keylogger, malware or a malicious extension reads your master as you type it. No derivation scheme fixes that.',
      },
      {
        title: 'Forgetting the parameters',
        body: 'Changed the length or the version and did not write it down? The password changes. Record the recipe or always stick to the standard format.',
      },
      {
        title: 'Forced password rotation',
        body: 'Some sites require periodic changes. Use the Version field — but remember which number is currently live.',
      },
    ],
  },

  compat: {
    title: 'In practice',
    subtitle: 'Tips for the real world, where forms do not always cooperate.',
    tips: [
      {
        title: 'The site rejected the password',
        body: 'Use the Compatible format: 12 characters, no symbols and no ambiguous characters gets past almost every stubborn validator.',
      },
      {
        title: 'You need to rotate a password',
        body: 'Bump Version from 1 to 2. The password changes completely and your master stays untouched.',
      },
      {
        title: 'Typing on a TV or console',
        body: 'The Letters only format gives 20 lowercase characters: still ~94 bits of entropy, without hunting for symbols on an on-screen keyboard.',
      },
      {
        title: 'No internet',
        body: 'After the first visit the page works offline. Install it as an app and it stays available in airplane mode.',
      },
      {
        title: 'Migrating gradually',
        body: 'Do not convert everything at once. Start with the critical accounts — email and banking — and move the rest as you use them.',
      },
      {
        title: 'Store the recipe, not the password',
        body: 'Write down service, login, version and format on paper or in a note. None of it is secret, and it is enough to regenerate everything.',
      },
      {
        title: 'Must it last decades?',
        body: 'Use the Long format (32 characters, over 200 bits) and a long master password. It also covers the still-distant scenario of quantum computers.',
      },
    ],
  },

  faq: {
    title: 'Frequently asked questions',
    items: [
      {
        q: 'What happens if I forget my master password?',
        a: 'You lose access to every derived password, with no recovery — there is no server and no copy. That is the direct trade-off of storing nothing. Choose a memorable phrase and, if it makes sense for you, keep a physical copy somewhere safe.',
      },
      {
        q: 'Is this safer than a traditional password manager?',
        a: 'It is a different trade-off, not strictly better. You swap the risk of a vault breach for having to remember the parameters and for not being able to rotate a single password without the Version field. Traditional managers also store useful metadata — security questions, recovery codes — that this method does not cover.',
      },
      {
        q: 'Is anything sent to a server?',
        a: 'No. The page is a static file served by GitHub Pages and makes no requests after loading — no analytics, no CDN, no external fonts. You can verify this in the browser Network tab, or simply turn off your internet and use it anyway.',
      },
      {
        q: 'Why does the button take a second or two?',
        a: 'The slowness is the security feature. Argon2id spends 64 MiB of memory and three passes on every derivation. For you that happens once; for someone guessing your master, it is that cost multiplied by billions of attempts.',
      },
      {
        q: 'Can I use it on several devices?',
        a: 'Yes, and that is the whole point: the same algorithm with the same inputs produces the same password on your phone, your laptop and someone else’s browser. There is nothing to sync.',
      },
      {
        q: 'Why does the password change when I adjust the length?',
        a: 'The format is part of the salt on purpose. That makes variants of the same account mathematically independent: whoever obtains the 12-character version learns nothing about the 32-character one.',
      },
      {
        q: 'How do I know the code does what it claims?',
        a: 'The entire cryptographic core fits in five small files, the specification is written out in plain prose, and there is a zero-dependency reference implementation in Node. The test suite compares both implementations character by character.',
      },
      {
        q: 'What is the shield next to the master password for?',
        a: 'It checks your master. If you mistype it, DPGen does not warn you: it silently generates a different password and you only find out at login. Tap the shield and, for 10 seconds, three symbols derived only from your master appear; if they are the usual ones, you typed it right. They only show when you ask, cost the same as testing a password guess at the default profile, and expose 24 bits of the whole master — so do not photograph or share them.',
      },
      {
        q: 'Does DPGen resist quantum computers?',
        a: 'As far as it depends on DPGen, yes. It uses no public-key cryptography (what Shor\'s algorithm breaks): only Argon2id and SHA-256. Against Grover\'s algorithm, a 104-bit password is equivalent, in the theoretical worst case, to about 52 bits, but that attack does not parallelize well and would need to run Argon2id inside a quantum circuit, which is not feasible today. The weakest link is still your master password. For anything that must last decades, use the Long format. The connection to the site and the project\'s signatures depend on external standards that are still migrating to post-quantum algorithms; SECURITY.md tracks this.',
      },
    ],
  },

  footer: {
    spec: 'Algorithm specification',
    code: 'Source code',
    reference: 'Reference implementation',
    license: 'MIT license',
    disclaimer:
      'Free software, provided as is, without warranty. Review the code before trusting it with your accounts.',
    version: 'App',
    algorithm: 'Algorithm',
    role: 'Dev',
    by: 'by Andrada\'s Dev',
    offline: 'Works offline',
  },
}
