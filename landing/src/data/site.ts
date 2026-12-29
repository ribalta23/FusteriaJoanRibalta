export const site = {
  name: 'Fusteria Joan Ribalta',
  legalName: 'Fusteria i Mobles Joan Ribalta',
  founded: 1985,
  phone: '666 59 08 33',
  phoneHref: 'tel:+34666590833',
  whatsapp: 'https://wa.me/34666590833',
  email: 'info@moblesjoanribalta.com',
  street: 'Carrer de Sant Eloi, 21',
  postalCode: '25300',
  city: 'Tàrrega',
  region: 'Lleida',
  hours: 'Dilluns a divendres, de 7:00 a 15:00',
  instagram: 'https://www.instagram.com/fusteriajoanribalta/',
  facebook: 'https://es-es.facebook.com/fusteriajoanribalta/',
  mapsEmbed:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d745.3344619186892!2d1.13599958077411!3d41.64844195173005!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x12a69eccd6da64a9%3A0x624c5747bd05a499!2sfusteria%20i%20mobles%20joan%20ribalta%20-%20t%C3%A0rrega!5e0!3m2!1ses!2ses!4v1678562494465!5m2!1ses!2ses',
  mapsLink: 'https://maps.google.com/?q=Fusteria+i+Mobles+Joan+Ribalta+T%C3%A0rrega',
  formEndpoint: 'https://formspree.io/f/mwkjgejl',
  apiUrl: 'https://fusteriajoanribalta.vyxel.dev',
};

export const yearsOfTrade = new Date().getFullYear() - site.founded;

/* Limits, in centimetres, of the piece of furniture visitors can resize in the hero */
export const piece = {
  width: { min: 120, max: 300, value: 240, step: 5 },
  height: { min: 130, max: 250, value: 200, step: 5 },
};

export const nav = [
  { id: 'proces', label: 'Com treballem' },
  { id: 'serveis', label: 'Serveis' },
  { id: 'qui-som', label: 'Qui som' },
  { id: 'on-som', label: 'On som' },
  { id: 'projectes', label: 'Projectes' },
  { id: 'preguntes', label: 'Preguntes' },
  { id: 'contacte', label: 'Contacte' },
];

export const services = [
  {
    drawing: 'moble',
    title: 'Mobiliari a mida',
    lead: 'Cada centímetre de casa teva, ben aprofitat.',
    description:
      'Dissenyem i fabriquem cuines integrades, armaris vestidors i mobiliari d’oficina pensats per a com vius i treballes, no per a un catàleg.',
    items: ['Cuines integrades', 'Armaris i vestidors', 'Mobiliari d’oficina', 'Restauració de mobles'],
  },
  {
    drawing: 'porxo',
    title: 'Fusteria exterior',
    lead: 'Espais de fora on voldràs passar les tardes.',
    description:
      'Tancaments, porxos, terrasses i elements decoratius fets amb fusta preparada per aguantar el sol, la pluja i el pas dels anys.',
    items: ['Tancaments', 'Porxos', 'Terrasses', 'Elements decoratius'],
  },
  {
    drawing: 'reforma',
    title: 'Reformes integrals',
    lead: 'Un sol equip, de la primera idea a l’última peça.',
    description:
      'Rehabilitem espais, canviem distribucions i renovem interiors sencers, coordinant tota la fusteria perquè tu no hagis de patir per res.',
    items: ['Rehabilitació d’espais', 'Canvis de distribució', 'Renovació d’interiors'],
  },
];

export const steps = [
  {
    title: 'Visita i mides',
    text: 'Venim a veure l’espai, escoltem què necessites i prenem les mides exactes. Sense pressa i sense compromís.',
  },
  {
    title: 'Disseny i pressupost',
    text: 'Et proposem un disseny amb materials i acabats, i un pressupost clar on saps què pagues per cada cosa.',
  },
  {
    title: 'Fabricació i muntatge',
    text: 'Fabriquem cada peça al nostre taller de Tàrrega i la muntem nosaltres mateixos, fins a l’últim ajust.',
  },
];

export const faqs = [
  {
    q: 'Quant costa demanar un pressupost?',
    a: 'Res. Venim a veure l’espai, prenem mides i et preparem un pressupost detallat sense cap compromís.',
  },
  {
    q: 'On treballeu?',
    a: 'Tenim el taller a Tàrrega i treballem sobretot a l’Urgell i les comarques del voltant. Si ets més lluny, pregunta’ns i ho mirem.',
  },
  {
    q: 'Quant temps triga un moble a mida?',
    a: 'Depèn de la mida i dels materials de cada projecte. Al pressupost t’indiquem un termini realista de fabricació i muntatge.',
  },
  {
    q: 'Feu també el muntatge?',
    a: 'Sí. Les mateixes persones que fabriquen les peces al taller són les que les venen a muntar a casa teva.',
  },
  {
    q: 'Quins materials feu servir?',
    a: 'Treballem amb fusta i taulers de primera qualitat, i t’ajudem a triar l’acabat que millor encaixa amb l’ús i l’estil de cada espai.',
  },
  {
    q: 'Restaureu mobles antics?',
    a: 'Sí. Recuperem mobles amb història perquè tornin a fer servei, respectant el seu caràcter original.',
  },
  {
    q: 'Quin horari teniu?',
    a: 'Som al taller de dilluns a divendres, de 7:00 a 15:00. Pots trucar, escriure per WhatsApp o fer servir el formulari en qualsevol moment.',
  },
];
