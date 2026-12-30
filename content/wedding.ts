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
  text: string;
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
      'Uma mesa. Muitas histórias. Todo o nosso amor. Sábado, 27 de fevereiro de 2027, jantar de casamento no Mézi em Santo André/SP.',
  },

  hero: {
    eyebrow: 'Save the Date',
    headline: 'A gente vai casar!',
    subheadline: 'E queremos viver esse encontro ao seu lado.',
    tagline: 'Uma mesa. Muitas histórias. Todo o nosso amor.',
    primaryCta: 'Confirmar presença',
    secondaryCta: 'Ver informações',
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
    time: '18h às 23h',
    pendingText: 'Data em breve.',
  },

  venue: {
    name: 'Mézi',
    cityShort: 'Santo André · SP',
    handle: '@espaco_mezi',
    instagramUrl: 'https://www.instagram.com/espaco_mezi/',
    menuUrl: 'https://livemenu.app/menu/6883db19a7a893fd38f271c1',
    address: 'Rua das Caneleiras, 500 · Bairro Jardim, Santo André/SP',
    arrivalNote: 'Recepção a partir das 18h',
    pendingNote: 'Nome e endereço serão adicionados em breve.',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=M%C3%A9zi+Rua+das+Caneleiras+500+Santo+Andr%C3%A9',
    mapsEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3654.806235177692!2d-46.54242482466823!3d-23.64710927874069!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce43003dea19a1%3A0x828a98da2d260c4d!2zTcOpemk!5e0!3m2!1spt-BR!2sbr!4v1795936459198!5m2!1spt-BR!2sbr',
  },

  /** Seção 02: O essencial (dados objetivos em cards) */
  summary: {
    eyebrow: 'o essencial',
    title: 'Informações importantes',
    includedItems: ['Entrada', 'Prato principal', 'Sobremesa', 'Bebidas'],
    kidsMenuNote:
      'Recém-nascidos, bebês e crianças de até 4 anos não pagam. Para as demais crianças, o cardápio é diferente, com refeições mais adaptáveis ao paladar infantil.',
  },

  /** Seção 03: Confirmação de Presença */
  rsvp: {
    eyebrow: 'confirmação de presença',
    title: 'Vamos reservar seu lugar à nossa mesa?',
    text: 'Para organizarmos os lugares no restaurante com carinho, confirme sua presença na lista abaixo.',
    /** ✎ Se definirem uma data-limite de confirmação, basta preencher aqui (ex.: '10 de fevereiro de 2027'). Enquanto null, nada é exibido. */
    deadline: null as string | null,
    successYes: 'Que alegria! Seu lugar à nossa mesa está anotado com muito carinho!',
    successNo: 'Agradecemos de coração por nos avisar. Sentiremos sua falta, e nosso carinho por você continua o mesmo!',
    closedText: 'As confirmações pelo site foram encerradas. Se precisar falar com a gente, manda uma mensagem!',
  },

  /** Seção 04: Como queremos celebrar (texto único e acolhedor) */
  celebration: {
    eyebrow: 'como queremos celebrar',
    title: 'Uma celebração ao redor da mesa',
    paragraphsBeforeHighlight: [
      'Desde o início, imaginamos nosso casamento assim: ao redor de uma mesa, com boas conversas, risadas, tempo sem pressa e, principalmente, perto das pessoas que fazem parte da nossa história.',
      'Escolhemos celebrar no restaurante Mézi, em um jantar com comanda individual. Sabemos que esse não é o formato mais comum para um casamento e que participar também significa assumir esse custo. Temos consciência de que isso pode não ser o ideal para todos e, acreditem, pensamos em outras possibilidades. Mas essa foi a maneira que encontramos para tornar possível a celebração que tanto sonhamos.',
      'Queremos compartilhar essa escolha com transparência, sem que ninguém se sinta pressionado ou constrangido. Entendemos que cada pessoa tem sua realidade e respeitamos isso de coração.',
    ],
    highlight: 'Mais do que qualquer coisa, queremos dividir esse momento com as pessoas que amamos.',
    closingParagraph:
      'Gostariamos muito que você possa estar conosco, será uma alegria imensa e contamos muito com a sua presneça. Mas, se não puderem, saibam que nosso carinho e o lugar que ocupam em nossa história continuarão exatamente os mesmos.',
    signOff: 'Com amor,',
  },

  /** Post em folha de caderno explicando como funciona e os valores do jantar */
  dinnerInfo: {
    eyebrow: 'um recadinho importante',
    title: 'Sobre o nosso jantar',
    includedItems: ['Entrada', 'Prato principal', 'Sobremesa', 'Bebidas'],
    adultsDetail: 'entrada + prato principal + sobremesa + bebidas',
    kidsLabel: 'Crianças (a partir de 5 anos)',
    kidsDetail: '50% do valor adulto',
    kidsMenuNote:
      'O cardápio é diferente, com refeições mais adaptáveis ao paladar infantil.',
    freeKidsLabel: 'Bebês e crianças até 4 anos',
    freeKidsDetail: 'incluindo recém-nascidos',
    freeKidsValue: 'Não pagam',
    paragraphs: [
      'Um detalhe importante para organizarmos tudo com carinho: nossa comemoração será um jantar completo no restaurante Mézi, com comanda individual.',
      'Queremos que todos saibam dessa informação com antecedência para que possam se organizar tranquilamente.',
    ],
    closing:
      'E, acima de tudo, queremos deixar uma coisa muito clara: o mais importante para nós é ter você presente. Sua companhia é o que realmente faz esse dia especial.',
    ctaLabel: 'Agora sim · Confirme sua presença',
  },

  /** Seção 05: O grande dia (localização, chegada e trajes, sem duplicar dados anteriores) */
  bigDay: {
    eyebrow: 'localização & orientações',
    title: 'O grande dia',
    text: 'Como chegar ao restaurante e dicas de traje para a nossa noite.',
  },

  dressCode: {
    eyebrow: 'trajes & paleta',
    title: 'Primavera · Verão colorido',
    intro: 'Uma noite leve e alegre pede cores vivas. Deixamos esta paleta como inspiração.',
    illustration: {
      src: '/photos/paleta-vestimenta.webp',
      alt: 'Ilustração em aquarela com vestidos fluidos coloridos da paleta primavera-verão',
      width: 1374,
      height: 710,
    },
    women: {
      title: 'Para elas',
      badge: 'Paleta Primavera · Verão',
      text: 'Sugerimos vestidos fluidos e alegres seguindo os tons da nossa paleta, dos corais e amarelos aos verdes, azuis e lilases (reservando o branco e off-white para a noiva ♥).',
    },
    men: {
      title: 'Para eles',
      badge: 'Social ou Esporte Chique',
      text: 'Roupa social leve ou esporte chique, confortável e alinhado para o jantar. Se quiser, vale combinar algum detalhe ou tom com a sua acompanhante.',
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

  /** Seção 06: Nossa história e nosso álbum (protagonismo para as fotos) */
  story: {
    eyebrow: 'nossa caminhada',
    title: 'Como tudo começou...',
    intro: 'Algumas histórias começam com uma amizade e encontram no amor um lugar para chamar de casa.',
    moments: [
      {
        label: 'da amizade ao amor',
        title: 'Um mesmo futuro',
        text: 'Começamos entre conversas leves e risadas, até descobrirmos como era bom dividir o tempo. Aos poucos, os sonhos individuais encontraram espaço em um mesmo futuro, nos dias extraordinários e também naqueles bem simples que mais gostamos de guardar.',
        photo: { src: '/photos/3.jpeg', alt: 'Michael e Camila em selfie no espelho', caption: 'nós dois', width: 1600, height: 2400 },
      },
      {
        label: 'o amor que escolhemos',
        title: 'Cuidar e caminhar junto',
        text: 'Em 1 Coríntios 13, aprendemos que o amor é paciente, bondoso e permanece. Acreditamos nesse cuidado diário e queremos levar para nossa casa o ensinamento de Jesus: “Que vos ameis uns aos outros, assim como eu vos amei.”',
        photo: { src: '/photos/11.jpeg', alt: 'Michael e Camila deitados na cama com o gatinho', caption: '', width: 1200, height: 1600 },
      },
      {
        label: 'parceria de vida',
        title: 'Nossos dias e nosso “sim”',
        text: 'Olhar para trás é reconhecer cada pessoa querida que torceu por nós e ajudou a construir quem somos. Agora damos o nosso “sim”, felizes por celebrar esse capítulo ao lado de vocês.',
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
      caption: 'a dupla está formada ❄️',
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

  /** Seção 07: Presentes (discreta e opcional) */
  gifts: {
    eyebrow: 'sem obrigação nenhuma',
    title: 'Lista de presentes',
    text: 'Antes de tudo: presente não é obrigatório. De verdade! O que a gente mais quer é você com a gente nesse dia.',
    note: 'Muita gente perguntou sobre presentes, então reunimos algumas ideias aqui, num lugar só, para ninguém dar nada repetido. Se não puder ou não quiser dar nada, está tudo certo, e ninguém precisa se sentir mal por isso. Sua presença já é o nosso presente.',
    steps: [
      'Escolha uma ideia (ou nenhuma, está tudo bem!)',
      'Faça o Pix (sem taxa) e avise a gente por aqui',
      'Vai comprar na loja? Marque aqui antes, pra ninguém repetir',
    ],
    messagePrompt: 'Quer deixar uma mensagem pra gente? Só se quiser, e do jeito que se sentir à vontade.',
    button: 'Ver sugestões de presentes',
    externalListUrl: null as string | null,
    items: [] as GiftItem[],
    emptyText: 'Ainda estamos organizando algumas sugestões com calma. Sua presença já é tudo para nós!',
  },

  footer: {
    closingHighlight: 'Uma mesa. Muitas histórias. Todo o nosso amor.',
    note: 'Michael & Camila · 27 de fevereiro de 2027',
    privacy:
      'Os dados da confirmação de presença são visíveis apenas para os noivos, exclusivamente para a organização dos lugares no restaurante, e serão apagados após o casamento.',
  },
};

export type Wedding = typeof wedding;
