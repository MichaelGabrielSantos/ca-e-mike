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
  text: string;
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
    first: 'Ca',
    second: 'Mike',
    /** Como aparece em títulos e no preview do WhatsApp */
    signature: 'Ca & Mike',
  },

  seo: {
    title: 'Ca & Mike vão casar! · Save the Date',
    description: 'A gente vai casar! E queremos muito ter você com a gente nesse dia.',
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
    isDefined: false,
    /** Ex.: 'Sábado, 12 de setembro de 2027' */
    label: 'A definir',
    /** Ex.: '12h30' */
    time: 'A definir',
    pendingText: 'Data em breve.',
  },

  venue: {
    /** Troque pelo nome do restaurante quando estiver definido */
    name: 'Restaurante',
    /** Ex.: 'Rua Tal, 123 · Bairro · Cidade' (null = ainda não definido) */
    address: null as string | null,
    pendingNote: 'Nome e endereço serão adicionados em breve.',
    /** Link do Google Maps (null = esconde o botão "Como chegar") */
    mapsUrl: null as string | null,
  },

  story: {
    title: 'Como tudo começou...',
    intro: 'Um pedacinho da nossa caminhada até aqui (a versão completa fica para a festa, ao vivo e com testemunhas).',
    moments: [
      {
        label: 'o começo',
        title: 'Onde tudo ganhou cor',
        text: 'De conversa em conversa, o que era encontro virou rotina boa, risada fácil e aquela certeza tranquila de que a gente combinava demais.',
        photo: { src: '/photos/3.jpeg', alt: 'Ca e Mike em selfie no espelho', caption: 'nós dois', width: 1600, height: 1200 },
      },
      {
        label: 'parceria',
        title: 'E não desgrudou mais',
        text: 'Entre jogos, piadas internas, shows, viagens e preguiça de domingo, qualquer lugar virou casa quando a gente está junto.',
        photo: { src: '/photos/4.jpeg', alt: 'Mike segurando Ca no colo rindo', caption: 'sempre assim', width: 1280, height: 1600 },
      },
      {
        label: 'nossa rotina',
        title: 'Nossa pequena família',
        text: 'Dividindo os dias, os sonhos, as cobertas e o espaço na cama com quem realmente manda na casa.',
        photo: { src: '/photos/11.jpeg', alt: 'Ca e Mike deitados na cama com o gatinho', caption: 'trio completo', width: 1200, height: 1600 },
      },
      {
        label: 'o pedido',
        title: 'E aí veio o "sim!"',
        text: 'Com o coração acelerado, sorriso de orelha a orelha e a resposta mais fácil da nossa vida.',
        photo: { src: '/photos/2.jpeg', alt: 'Ca e Mike mostrando o anel de noivado', caption: 'mil vezes sim!', width: 960, height: 1280 },
      },
    ] satisfies StoryMoment[],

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
    title: 'Pra todo mundo se organizar com calma',
    // Os valores (R$ 250 / R$ 125) aparecem logo após o primeiro parágrafo
    // e vêm de PRICING em lib/rsvp.ts, para nunca ficarem diferentes do RSVP.
    paragraphs: [
      'Um detalhe importante para organizarmos tudo com carinho: nossa comemoração será em um restaurante, com consumo e comanda individual.',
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
