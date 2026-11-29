/**
 * ✎ CONTEÚDO DO SITE: edite tudo por aqui.
 *
 * Fotos: coloque os arquivos em /public/photos e informe o caminho
 * (ex.: '/photos/ca-crianca.png'). Pode ser JPG/PNG grande: o Next.js
 * converte automaticamente para AVIF/WebP no tamanho certo.
 * Para o efeito de "recorte" do hero, prefira PNG com fundo transparente.
 * Enquanto `src` for null, aparece um espaço reservado ilustrado.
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
  paragraphs: string[];
  photo: Photo;
}

export interface GiftItem {
  title: string;
  description?: string;
  /** Link externo (loja, cota, Pix etc.). Abre em nova aba. */
  url: string;
  /** Texto opcional do valor, exatamente como deve aparecer */
  priceLabel?: string;
}

export const wedding = {
  couple: {
    first: 'Camila',
    second: 'Michael',
    /** Como aparece em títulos e no preview do WhatsApp */
    signature: 'Michael & Camila',
    shortSignature: 'Ca & Mike',
  },

  seo: {
    title: 'Michael & Camila · 27.02.2027',
    description: 'A gente vai casar! Sábado, 27 de fevereiro de 2027 — queremos muito ter você com a gente nesse dia.',
  },

  hero: {
    eyebrow: 'Save the Date',
    headline: 'A gente vai casar!',
    subheadline: 'E queremos muito ter você com a gente nesse dia.',
    cta: 'Conheça os detalhes',
    poster: {
      src: '/photos/save-the-date.webp',
      alt: 'Colagem artesanal Save the Date com fotos de infância de Ca e Mike',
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

  /**
   * Data e horário. Enquanto `isDefined` for false, o site mostra
   * "Data em breve." e "A definir" (sem contagem regressiva).
   */
  date: {
    isDefined: true,
    /** Texto curto dentro do carimbo redondo do Hero */
    stampText: '27.02.2027',
    /** Como aparece na seção O Grande Dia e no preview */
    label: 'Sábado, 27 de fevereiro de 2027',
    time: 'Horário de almoço',
    pendingText: 'Data em breve.',
  },

  venue: {
    name: 'Mézi',
    handle: '@espaco_mezi',
    instagramUrl: 'https://www.instagram.com/espaco_mezi/',
    menuUrl: 'https://livemenu.app/menu/6883db19a7a893fd38f271c1',
    address: 'Rua das Caneleiras, 500 · Bairro Jardim, Santo André - SP',
    pendingNote: 'Nome e endereço serão adicionados em breve.',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=M%C3%A9zi+Rua+das+Caneleiras+500+Santo+Andr%C3%A9',
    mapsEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3654.806235177692!2d-46.54242482466823!3d-23.64710927874069!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce43003dea19a1%3A0x828a98da2d260c4d!2zTcOpemk!5e0!3m2!1spt-BR!2sbr!4v1795936459198!5m2!1spt-BR!2sbr',
  },

  story: {
    title: 'Como tudo começou...',
    intro: 'Algumas histórias começam com uma amizade e encontram no amor um lugar para chamar de casa.',
    moments: [
      {
        label: 'da amizade ao amor',
        title: 'Um mesmo futuro',
        paragraphs: [
          'A nossa começou entre conversas, risadas e a descoberta de alguém com quem era bom compartilhar o tempo. Aos poucos, aquela amizade ganhou novos significados, e os sonhos que antes eram individuais passaram a encontrar espaço em um mesmo futuro.',
          'Hoje, escolhemos caminhar juntos. Compartilhar a vida, os planos, os dias extraordinários e também aqueles tão simples que, no fim, são os que mais queremos guardar.',
        ],
        photo: { src: '/photos/3.jpeg', alt: 'Michael e Camila em selfie no espelho', caption: 'nós dois', width: 1600, height: 1200 },
      },
      {
        label: 'sobre compartilhar',
        title: 'Como um almoço de domingo',
        paragraphs: [
          'E é justamente sobre compartilhar que imaginamos nosso casamento.',
          'Queremos nos sentar à mesa, juntos, como em um almoço de domingo. Daqueles em que a comida é apenas uma parte daquilo que acontece. Em que as conversas atravessam a mesa, as risadas se espalham, o tempo parece desacelerar e, entre um abraço e outro, somos lembrados de que a vida é mais bonita quando compartilhada.',
        ],
        photo: { src: '/photos/4.jpeg', alt: 'Michael segurando Camila no colo rindo', caption: 'sempre assim', width: 1280, height: 1600 },
      },
      {
        label: 'o amor que escolhemos',
        title: 'Cuidar e caminhar junto',
        paragraphs: [
          'Em 1 Coríntios 13, aprendemos que o amor é paciente, bondoso, não busca seus próprios interesses e permanece. E talvez seja nisso que mais acreditamos: que amar é escolher, todos os dias, cuidar, compreender, caminhar junto e construir algo que seja maior do que nós dois.',
          'Jesus nos ensinou: “Que vos ameis uns aos outros, assim como eu vos amei.” E é esse amor que desejamos levar para nossa casa, para nossa família e para todas as pessoas que fazem parte de nossas vidas.',
        ],
        photo: { src: '/photos/11.jpeg', alt: 'Michael e Camila deitados na cama com o gatinho', caption: 'nossa casa', width: 1200, height: 1600 },
      },
      {
        label: 'quem realmente importa',
        title: 'Em volta de uma mesma mesa',
        paragraphs: [
          'Queremos olhar ao redor e encontrar as pessoas que amamos. Aqueles que fazem parte da nossa história, que torcem por nós, que nos acompanham e que, de alguma maneira, também ajudaram a construir quem somos.',
          'Para nós, casar é isso: escolher continuar dividindo a vida e reunir, em volta de uma mesma mesa, aqueles com quem queremos dividir essa alegria.',
          'Não imaginamos um dia perfeito por grandes acontecimentos, mas pela presença de cada pessoa querida, pelas histórias que serão contadas, pelos brindes, pelos sorrisos e pelo amor que, esperamos, estará presente em cada canto.',
        ],
        photo: { src: '/photos/2.jpeg', alt: 'Michael e Camila mostrando o anel de noivado', caption: 'mil vezes sim!', width: 960, height: 1280 },
      },
    ] satisfies StoryMoment[],

    closing: {
      paragraphs: [
        'É assim que queremos celebrar.',
        'Com uma mesa cheia, o coração tranquilo e a felicidade de estarmos cercados por quem realmente importa.',
        'Porque, no fim, a vida é feita dessas pequenas grandes reuniões. E não existe lugar melhor para celebrar o amor do que ao lado de quem amamos.',
        'Que essa mesa seja o primeiro retrato de tantas outras que ainda teremos: em nossa casa, em nossos domingos, em nossas conquistas e em todos os momentos em que a vida nos permitir reunir aqueles que amamos.',
      ],
      signOff: 'Com amor,',
      signature: 'Michael & Camila',
      tagline: 'Uma mesa. Muitas histórias. Todo o nosso amor.',
    },

    /** Foto parzinho: ficam sempre coladas uma ao lado da outra */
    pairedPhotos: {
      left: {
        src: '/photos/parzin1.jpeg',
        alt: 'Mike deitado na neve fazendo pose',
        caption: 'ele na neve',
        width: 1200,
        height: 1600,
      } satisfies Photo,
      right: {
        src: '/photos/parzin2.jpeg',
        alt: 'Ca deitada na neve na mesma pose',
        caption: 'ela na neve',
        width: 1200,
        height: 1600,
      } satisfies Photo,
      caption: 'nosso parzinho na neve ❄️',
    },

    /** Mural de polaroids com os demais registros enumerados */
    albumTitle: 'Nosso mural de memórias',
    album: [
      { src: '/photos/1.jpeg', alt: 'Ca e Mike no show do Bruno Mars', caption: 'no Bruninho!', width: 960, height: 1280 },
      { src: '/photos/10.jpeg', alt: 'Beijo na neve nas montanhas', caption: 'frio & coração quentinho', width: 960, height: 1280 },
      { src: '/photos/6.jpeg', alt: 'Ca e Mike com camisetas do Hellfire Club', caption: 'dupla nerd', width: 960, height: 1280 },
      { src: '/photos/7.jpeg', alt: 'Beijo no rosto em dia de sol', caption: 'meu lugar favorito', width: 1170, height: 1536 },
      { src: '/photos/8.jpeg', alt: 'Ca e Mike no festival The Town', caption: 'dia de festival', width: 960, height: 1280 },
      { src: '/photos/5.jpeg', alt: 'Ca e Mike de óculos escuros no espelho', caption: 'parceiros de tudo', width: 1440, height: 1081 },
      { src: '/photos/9.jpeg', alt: 'Selfie divertida à noite fazendo careta', caption: 'sem maturidade', width: 960, height: 1280 },
      { src: '/photos/13.jpeg', alt: 'Ca e Mike abraçados na praia à noite', caption: 'pé na areia', width: 960, height: 1280 },
    ] satisfies Photo[],
  },

  bigDay: {
    title: 'Vamos comemorar juntos?',
    text: 'Estamos preparando um encontro especial para celebrar esse momento com as pessoas que fazem parte da nossa história.',
  },

  importantInfo: {
    eyebrow: 'um recadinho importante',
    title: 'Sobre o nosso almoço',
    includedItems: ['Entrada', 'Prato principal', 'Sobremesa', 'Bebidas'],
    paragraphs: [
      'Um detalhe importante para organizarmos tudo com carinho: nossa comemoração será um almoço completo no restaurante Mézi, com comanda individual.',
      'Queremos que todos saibam dessa informação com antecedência para que possam se organizar tranquilamente.',
    ],
    closing:
      'E, acima de tudo, queremos deixar uma coisa muito clara: o mais importante para nós é ter você presente. Sua companhia é o que realmente faz esse dia especial.',
  },

  rsvp: {
    title: 'Você vem comemorar com a gente?',
    text: 'Estamos ansiosos para celebrar esse momento ao lado de pessoas especiais. Conta pra gente se podemos reservar um lugar para você!',
    successYes: 'Que alegria! Estamos muito felizes em saber que você estará com a gente!',
    successNo: 'Sentiremos sua falta, mas agradecemos por fazer parte da nossa história!',
    closedText: 'As confirmações estão encerradas. Se precisar falar com a gente, manda uma mensagem!',
  },

  gifts: {
    title: 'Já temos o melhor presente: você!',
    text: 'De verdade, sua presença é o que mais importa para nós. Mas, se você fizer questão de nos presentear, preparamos algumas sugestões com muito carinho.',
    button: 'Ver lista de presentes',
    /** Link para uma lista externa completa (null = não mostra) */
    externalListUrl: null as string | null,
    /** Itens sugeridos. Vazio = mostra o aviso "em breve". */
    items: [] as GiftItem[],
    emptyText: 'Estamos montando as sugestões com carinho. Volta aqui daqui a pouquinho!',
  },

  footer: {
    note: 'Feito à mão (e no código) por nós dois.',
    privacy:
      'Seus dados do formulário de presença são usados só para organizar a festa, ficam visíveis apenas para os noivos e serão apagados depois do casamento. Quer remover antes? É só pedir pra gente.',
  },
};

export type Wedding = typeof wedding;
