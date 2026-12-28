/* =====================================================================
   GALLETICA · configuración editable
   Todo el contenido del menú vive aquí: cambia nombres, precios,
   descripciones o reseñas y la web se actualiza sola.
   ===================================================================== */
window.GALLETICA = {
  // Usuario de Instagram (sin @). Se usa para el perfil y para los DMs.
  instagram: 'galleti_ca',

  // WhatsApp opcional: código de país + número, solo dígitos.
  // Ejemplo México: '525512345678' (52 y los 10 dígitos). Si lo dejas vacío, el botón no aparece.
  whatsapp: '',

  currency: '$',

  // Categorías del menú (en el orden en que aparecen).
  categories: [
    { id: 'galleticas', title: 'GalletiCas', script: 'galleticas' },
    { id: 'bowls', title: 'Bowl', script: 'bowl' },
  ],

  // Productos. `word` es la palabra gigante del slider; `look` define colores.
  products: [
    {
      id: 'besitos', cat: 'galleticas', name: 'Besitos de nuez', unit: '50 g', price: 30,
      word: 'Besitos', desc: 'Bocaditos de nuez que se deshacen en la boca. Se venden por 50 g.',
      img: 'p-besitos', look: { bg: '#CDB894', word: '#8D191C', ui: 'dark' },
    },
    {
      id: 'abracitos', cat: 'galleticas', name: 'Abracitos de naranja', price: 23,
      word: 'Abracitos', desc: 'Galletas con sabor a naranja para abrazar el antojo.',
      img: 'p-abracitos', look: { bg: '#FBEACB', word: '#E0661A', ui: 'dark' },
    },
    {
      id: 'roles', cat: 'galleticas', name: 'Roles de canela', price: 45,
      word: 'Roles', desc: 'Suaves, enrollados y con mucha canela.',
      img: 'p-roles', look: { bg: '#87452A', word: '#FBE4C8', ui: 'light' },
    },
    {
      id: 'chocolate', cat: 'galleticas', name: 'Galleticas de Chocolate', price: 25,
      word: 'Chocolate', desc: 'La clásica: chocolate en cada mordida.',
      img: 'p-chocolate', look: { bg: '#2B140D', word: '#F3D9B8', ui: 'light' },
    },
    {
      id: 'arandano', cat: 'galleticas', name: 'Galleticas de Arándano con Chocolate Blanco', short: 'Arándano y Chocolate Blanco', price: 30,
      word: 'Arándano', desc: 'Arándano y chocolate blanco: dulce, frutal y suave.',
      img: 'p-arandano', look: { bg: '#EFC3BC', word: '#8D191C', ui: 'dark' },
    },
    {
      id: 'galletica-bowl', cat: 'bowls', name: 'Galletica bowl', price: 130,
      word: 'Bowl', desc: 'Un bowl lleno de galleticas para compartir (o no).',
      img: 'p-bowl-galletica', look: { bg: '#F2D69A', word: '#8D191C', ui: 'dark' },
    },
    {
      id: 'rolitos-bowl', cat: 'bowls', name: 'Rolitos bowl', price: 130,
      word: 'Rolitos', desc: 'Un bowl de rolitos de canela para la mesa.',
      img: 'p-bowl-rolitos', look: { bg: '#5C0E12', word: '#FBDDC0', ui: 'light' },
    },
    {
      id: 'xoxo-bowl', cat: 'bowls', name: 'XOXO bowl', price: 170,
      word: 'XOXO', desc: 'Para mandar besos y abrazos. Ideal para regalar.',
      img: 'p-bowl-xoxo', look: { bg: '#E68C98', word: '#FFF3E6', ui: 'dark' },
    },
  ],

  // Pago por transferencia: se muestra en la tarjeta 3D y al enviar el pedido.
  payment: {
    clabe: '012180015410613401', // CLABE interbancaria, 18 dígitos sin espacios
    bank: 'BBVA',
    holder: 'Camila Granados',
  },

  // Envío a domicilio. El cliente elige su zona y el costo se suma al total.
  // lat/lng: punto aproximado de Coapa. Con él, el botón "Calcular con mi ubicación"
  // mide la distancia en línea recta y elige la zona. Pon la ubicación exacta si quieres.
  // maxKm: la zona aplica por debajo de esa distancia; la última zona cubre el resto.
  delivery: {
    origin: 'Coapa, CDMX',
    lat: 19.2990,
    lng: -99.1270,
    zones: [
      { id: 'cerca', label: 'A menos de 10 km de Coapa', short: 'a menos de 10 km de Coapa', maxKm: 10, fee: 0 },
      { id: 'lejos', label: 'A 10 km o más de Coapa', short: 'a 10 km o más de Coapa', fee: 50 },
    ],
  },

  // Horario de pedidos (hora de Ciudad de México). Días: 0 = domingo … 6 = sábado.
  // stepMinutes: cada cuánto se ofrecen horas de entrega.
  // sameDayNoticeMinutes: para entregas el mismo día, minutos mínimos desde ahora.
  schedule: { days: [2, 3, 4, 5, 6], open: '09:00', close: '19:00', stepMinutes: 30, sameDayNoticeMinutes: 60 },

  // Pedidos grandes: desde este total (productos) se piden con días de anticipación.
  largeOrder: { minTotal: 500, leadDays: 3 },

  // Referencias de clientes reales. Ejemplo:
  // { text: 'Los besitos están increíbles.', name: 'Nombre o @usuario', product: 'Besitos de nuez' },
  // Mientras esté vacío, la sección invita a dejar reseña por Instagram.
  reviews: [],
};
