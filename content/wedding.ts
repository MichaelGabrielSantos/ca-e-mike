/**
 * ✎ CONTEÚDO DO SITE: edite tudo por aqui.
 *
 * Fotos: coloque os arquivos em /public/photos e informe o caminho.
 * O Next.js converte automaticamente para AVIF/WebP no tamanho certo.
 */

export interface Photo {
  src: string | null;
  alt: string;
  /** Legenda manuscrita que aparece perto da foto */
  caption?: string;
  /** Largura/altura originais (proporção), usadas para evitar layout shift */
  width: number;
  height: number;
}

export interface StoryMoment {
  label: string;
  title: string;
  summary: string;
  paragraphs: string[];
  photo: Photo;
}

export interface GiftItem {
  title: string;
  description?: string;
  url: string;
  priceLabel?: string;
}

export const wedding = {
  couple: {
    first: 'Camila',
    second: 'Michael',
    signature: 'Michael & Camila',
    shortSignature: 'Ca & Mike',
  },

  seo: {
    title: 'Michael & Camila · 27.02.2027',
    description:
      'Uma mesa. Muitas histórias. Todo o nosso amor. Sábado, 27 de fevereiro de 2027 — Jantar de casamento no Mézi (Santo André/SP).',
  },

  hero: {
    eyebrow: 'Save the Date',
    headline: 'A gente vai casar!',
    subheadline: '',
    tagline: 'Uma mesa. Muitas histórias. Todo o nosso amor.',
    primaryCta: 'Confirmar presença',
    secondaryCta: 'Ver informações do dia',
    poster: {
      src: '/photos/save-the-date.webp',
      alt: 'Colagem artesanal Save the Date com fotos de infância de Camila e Michael',
      width: 1144,
      height: 1375,
    },
    photos: {
      first: {
        src: null,
        alt: 'Ca criança',
        caption: 'ela',
        width: 600,
        height: 800,
      } satisfies Photo,
      second: {
        src: null,
        alt: 'Mike criança',
        caption: 'ele',
        width: 600,
        height: 800,
      } satisfies Photo,
    },
  },

  date: {
    isDefined: true,
    stampText: '27.02.2027',
    shortDate: '27 de fevereiro de 2027',
    weekday: 'Sábado',
    label: 'Sábado, 27 de fevereiro de 2027',
    time: '18h as 23h',
    pendingText: 'Data em breve.',
  },

  venue: {
    name: 'Mézi',
    cityShort: 'Santo André · SP',
    handle: '@espaco_mezi',
    instagramUrl: 'https://www.instagram.com/espaco_mezi/',
    menuUrl: 'https://livemenu.app/menu/6883db19a7a893fd38f271c1',
    address: 'Rua das Caneleiras, 500 · Bairro Jardim, Santo André - SP',
    pendingNote: 'Nome e endereço serão adicionados em breve.',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=M%C3%A9zi+Rua+das+Caneleiras+500+Santo+Andr%C3%A9',
    mapsEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3654.806235177692!2d-46.54242482466823!3d-23.64710927874069!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce43003dea19a1%3A0x828a98da2d260c4d!2zTcOpemk!5e0!3m2!1spt-BR!2sbr!4v1795936459198!5m2!1spt-BR!2sbr',
  },

  /** Resumo rápido logo após o Hero para quem quer encontrar tudo em segundos */
  summary: {
    eyebrow: 'em um olhar',
    title: 'O essencial do nosso encontro',
    subtitle:
      'Uma celebração íntima e acolhedora, pensada como um Jantar de domingo ao lado das pessoas mais importantes da nossa vida.',
  },

  story: {
    title: 'Como tudo começou...',
    intro: 'Algumas histórias começam com uma amizade e encontram no amor um lugar para chamar de casa.',
    moments: [
      {
        label: 'da amizade ao amor',
        title: 'Um mesmo futuro',
        summary: 'O que começou em amizade virou o sonho de construir uma vida inteira juntos.',
        paragraphs: [
          'A nossa história começou entre conversas e risadas, até descobrirmos alguém com quem era bom compartilhar o tempo. Aos poucos, aquela amizade ganhou novos significados, e os sonhos que antes eram individuais passaram a encontrar espaço em um mesmo futuro.',
          'Hoje, escolhemos caminhar juntos. Compartilhar a vida, os planos, os dias extraordinários e também aqueles tão simples que, no fim, são os que mais queremos guardar.',
        ],
        photo: { src: '/photos/3.jpeg', alt: 'Michael e Camila em selfie no espelho', caption: 'nós dois', width: 1600, height: 2100 },
      },
      {
        label: 'o amor que escolhemos',
        title: 'Cuidar e caminhar junto',
        summary: 'Amar, para nós, é escolher todos os dias o cuidado, a paciência e a parceria.',
        paragraphs: [
          'Em 1 Coríntios 13, aprendemos que o amor é paciente, bondoso, não busca seus próprios interesses e permanece. E talvez seja nisso que mais acreditamos: que amar é escolher, todos os dias, cuidar, compreender, caminhar junto e construir algo que seja maior do que nós dois.',
          'Jesus nos ensinou: “Que vos ameis uns aos outros, assim como eu vos amei.” E é esse amor que desejamos levar para nossa casa, para nossa família e para todas as pessoas que fazem parte de nossas vidas.',
        ],
        photo: { src: '/photos/11.jpeg', alt: 'Michael e Camila deitados na cama com o gatinho', caption: '', width: 1200, height: 1600 },
      },
      {
        label: 'parceria de vida',
        title: 'Nossos dias e nosso “sim”',
        summary: 'Das coisas mais simples às grandes alegrias, cada passo nos trouxe até este dia.',
        paragraphs: [
          'Queremos olhar ao redor e encontrar as pessoas que amamos. Aqueles que fazem parte da nossa história, que torcem por nós, que nos acompanham e que, de alguma maneira, também ajudaram a construir quem somos.',
        ],
        photo: { src: '/photos/2.jpeg', alt: 'Michael e Camila mostrando o anel de noivado', caption: 'mil vezes sim!', width: 960, height: 1280 },
      },
    ] satisfies StoryMoment[],

    pairedPhotos: {
      left: {
        src: '/photos/parzin1.jpeg',
        alt: 'Michael deitado na neve fazendo pose',
        caption: '',
        width: 1200,
        height: 1600,
      } satisfies Photo,
      right: {
        src: '/photos/parzin2.jpeg',
        alt: 'Camila deitada na neve na mesma pose',
        caption: '',
        width: 1200,
        height: 1600,
      } satisfies Photo,
      caption: 'a dupla esta formada ❄️',
    },

    albumTitle: 'Nosso álbum de memórias',
    albumSubtitle: 'Pra sempre',
    album: [
      { src: '/photos/4.jpeg', alt: 'Michael segurando Camila no colo rindo', caption: '', width: 1280, height: 1600 },
      { src: '/photos/1.jpeg', alt: 'Camila e Michael no show do Bruno Mars', caption: '', width: 960, height: 1280 },
      { src: '/photos/10.jpeg', alt: 'Beijo na neve nas montanhas', caption: '', width: 960, height: 1280 },
      { src: '/photos/6.jpeg', alt: 'Camila e Michael com camisetas do Hellfire Club', caption: '', width: 960, height: 1280 },
      { src: '/photos/7.jpeg', alt: 'Beijo no rosto em dia de sol', caption: '', width: 1170, height: 1536 },
      { src: '/photos/8.jpeg', alt: 'Camila e Michael no festival The Town', caption: '', width: 960, height: 1280 },
      { src: '/photos/5.jpeg', alt: 'Camila e Michael de óculos escuros no espelho', caption: '', width: 1440, height: 1081 },
      { src: '/photos/9.jpeg', alt: 'Selfie divertida à noite fazendo careta', caption: '', width: 960, height: 1280 },
      { src: '/photos/13.jpeg', alt: 'Camila e Michael abraçados na praia à noite', caption: '', width: 960, height: 1280 },
    ] satisfies Photo[],
  },

  /** Seção 04: O significado da nossa mesa */
  tableMeaning: {
    eyebrow: 'o significado da nossa celebração',
    title: 'Como um Jantar de domingo',
    lead: 'Para nós, casar é escolher continuar dividindo a vida e reunir, em volta de uma mesma mesa, aqueles com quem queremos dividir essa alegria.',
    highlights: [
      'Queremos nos sentar à mesa, juntos, como em um Jantar de domingo. Daqueles em que a comida é apenas uma parte daquilo que acontece. Em que as conversas atravessam a mesa, as risadas se espalham, o tempo parece desacelerar e, entre um abraço e outro, somos lembrados de que a vida é mais bonita quando compartilhada.',
      'Não imaginamos um dia perfeito por grandes acontecimentos, mas pela presença de cada pessoa querida, pelas histórias que serão contadas, pelos brindes, pelos sorrisos e pelo amor que, esperamos, estará presente em cada canto.',
    ],
    letterContinuation: [
      'É assim que queremos celebrar: com uma mesa cheia, o coração tranquilo e a felicidade de estarmos cercados por quem realmente importa.',
      'Porque, no fim, a vida é feita dessas pequenas grandes reuniões. E não existe lugar melhor para celebrar o amor do que ao lado de quem amamos.',
      'Que essa mesa seja o primeiro retrato de tantas outras que ainda teremos: em nossa casa, em nossos domingos, em nossas conquistas e em todos os momentos em que a vida nos permitir reunir aqueles que amamos.',
    ],
    signOff: 'Com amor,',
    signature: 'Michael & Camila',
    tagline: 'Uma mesa. Muitas histórias. Todo o nosso amor.',
  },

  bigDay: {
    eyebrow: 'data, horário e local',
    title: 'O grande dia',
    text: 'Todas as coordenadas para nos encontrarmos com tranquilidade em Santo André.',
  },

  dressCode: {
    eyebrow: 'dica de traje & cores',
    title: 'Primavera · Verão colorido',
    intro:
      'Nosso Jantar será iluminado e com clima de verão! Deixamos uma inspiração leve de cores e trajes para entrarmos na mesma sintonia.',
    illustration: {
      src: '/photos/paleta-vestimenta.webp',
      alt: 'Ilustração em aquarela com vestidos fluidos coloridos da paleta primavera-verão',
      width: 1374,
      height: 710,
    },
    women: {
      title: 'Para elas',
      badge: 'Paleta Primavera · Verão',
      text: 'Sugerimos vestidos leves e alegres inspirados na nossa paleta primavera/verão — dos tons solares e vibrantes aos verdes, azuis e lilases (deixando o branco e off-white reservados para a noiva ♥).',
    },
    men: {
      title: 'Para eles',
      badge: 'Social ou Esporte Chique',
      text: 'Roupa social leve ou esporte chique — confortável para o Jantar e elegante na medida certa. Se quiser, vale super combinar algum detalhe ou tom acompanhando a sua acompanhante!',
    },
    palette: [
      { name: 'Coral', dressHex: '#F88B70', dotHex: '#F6755B' },
      { name: 'Rosa framboesa', dressHex: '#DE5472', dotHex: '#E7627D' },
      { name: 'Rosa médio', dressHex: '#ED7F8F', dotHex: '#F17A8A' },
      { name: 'Laranja tangerina', dressHex: '#FBA550', dotHex: '#FAA64C' },
      { name: 'Amarelo solar', dressHex: '#FBCA55', dotHex: '#FCCB53' },
      { name: 'Verde-lima', dressHex: '#C2B855', dotHex: '#C1C86E' },
      { name: 'Verde-folha', dressHex: '#76B181', dotHex: '#76B181' },
      { name: 'Verde-menta', dressHex: '#AED9D3', dotHex: '#ADDBC8' },
      { name: 'Verde-turquesa', dressHex: '#61B8A4', dotHex: '#57B4BC' },
      { name: 'Azul-celeste', dressHex: '#A3BEDE', dotHex: '#A7C3DF' },
      { name: 'Azul royal', dressHex: '#3D65AB', dotHex: '#5376B5' },
      { name: 'Lilás lavanda', dressHex: '#DDC1CF', dotHex: '#DDC1CF' },
      { name: 'Roxo orquídea', dressHex: '#A56893', dotHex: '#B382BD' },
    ],
  },

  /** Seção 06: Sobre o nosso Jantar — transparência e acolhimento */
  lunchInfo: {
    eyebrow: 'transparência & carinho',
    title: 'Sobre o nosso Jantar',
    subtitle: 'Como vai funcionar o nosso encontro no restaurante Mézi.',
    formatIntro: [
      'Desde o início, imaginamos nosso casamento de uma maneira muito especial: ao redor de uma mesa, como em um Jantar de domingo, compartilhando uma refeição, boas conversas e a companhia das pessoas que fazem parte da nossa história.',
      'Mais do que uma festa ou uma grande produção, nosso desejo é reunir pessoas queridas, olhar ao redor e reconhecer em cada rosto alguém que gostaríamos de ter ao nosso lado nesse momento.',
      'Para tornar esse encontro possível no lugar que escolhemos, optamos pelo formato de Jantar do restaurante Mézi, que trabalha com comanda individual. Assim, cada convidado realiza o pagamento do próprio Jantar diretamente ao estabelecimento.',
    ],
    menuIntro: 'O menu é completo, incluindo entrada, prato principal, sobremesa e bebidas, com os seguintes valores:',
    includedItems: ['Entrada', 'Prato principal', 'Sobremesa', 'Bebidas'],
    transparencyNote:
      'Queremos compartilhar essa informação com toda a transparência, para que vocês possam se organizar com antecedência e tranquilidade.',
    empathyParagraphs: [
      'Sabemos que esse formato envolve um compromisso financeiro e entendemos que ele pode não ser viável para todos devido ao tempo. Por isso, queremos deixar algo muito claro: não queremos que ninguém se sinta pressionado ou constrangido.',
    ],
    presenceHighlight: 'A nossa maior vontade é ter vocês conosco.',
    closingParagraphs: [
      'Escolhemos esse formato porque foi a maneira que encontramos de tornar possível esse encontro, mas o que dá sentido a ele não é o restaurante, o Jantar ou qualquer detalhe da organização. São as pessoas que estarão sentadas à mesa conosco.',
      'Não esperamos nada além de carinho e amor. Se puderem estar presentes, será uma alegria imensa. E, se não puderem, nosso carinho por vocês continuará sendo o mesmo.',
    ],
    signOff: 'Com amor,',
  },

  /** Seção 07: Confirmação de Presença — prioridade máxima */
  rsvp: {
    eyebrow: 'confirmação de presença',
    title: 'Vamos reservar seu lugar à nossa mesa?',
    text: 'Estamos organizando tudo com muito carinho e precisamos saber quem estará conosco para preparar esse encontro. Por isso, pedimos que confirme sua presença na lista.',
    /** ✎ Se definirem uma data-limite de confirmação, basta preencher aqui (ex.: '10 de fevereiro de 2027'). Enquanto null, nada é exibido. */
    deadline: null as string | null,
    successYes: 'Que alegria! Seu lugar à nossa mesa está anotado com muito carinho!',
    successNo: 'Agradecemos de coração por nos avisar. Sentiremos sua falta, e nosso carinho por você continua o mesmo!',
    closedText: 'As confirmações pelo site foram encerradas. Se precisar falar com a gente, manda uma mensagem!',
  },

  /** Seção 08: Presentes — discreta, opcional e secundária */
  gifts: {
    eyebrow: 'opcional',
    title: 'Se quiser nos presentear...',
    paragraphs: [
      'Ter você conosco já significa muito para nós. Sua presença é o que realmente desejamos para esse dia.',
      'Mas, se ainda assim você fizer questão de nos presentear, preparamos algumas sugestões com muito carinho. Não existe qualquer obrigação. O mais importante é compartilhar esse momento com você.',
    ],
    button: 'Ver sugestões de presentes',
    externalListUrl: null as string | null,
    items: [] as GiftItem[],
    emptyText: 'Ainda estamos organizando algumas sugestões com calma. Sua presença já é tudo para nós!',
  },

  footer: {
    closingHighlight: 'Queremos você à nossa mesa.',
    note: 'Feito com carinho por Michael & Camila · 27.02.2027',
    privacy:
      'As informações enviadas na confirmação de presença ficam visíveis apenas para os noivos, exclusivamente para a organização dos lugares no restaurante, e serão apagadas após o casamento.',
  },
};

export type Wedding = typeof wedding;
