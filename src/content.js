// Textos largos de la web: guías y páginas legales.
// Bloques: ['p', texto] | ['h', título] | ['list', [items]] | ['tip', texto]

export const GUIDES = [
  {
    id: 'primera-compra', img: 'pika037', mins: 8, cat: 'Empezar',
    title: 'Tu primera compra sin pagar de más',
    intro: 'Qué comprar primero, dónde y cuánto pagar para que tu primera caja no sea un error caro.',
    blocks: [
      ['p', 'Casi todo el mundo empieza igual: ve un set nuevo, se emociona y compra la primera caja que encuentra. El problema es que el mismo producto puede costar un 40 % más según la tienda y el día. Con cuatro reglas te ahorras ese susto.'],
      ['h', 'Decide qué quieres: abrir o coleccionar'],
      ['p', 'Si lo que te gusta es abrir sobres, busca el producto con más sobres por euro. Si quieres completar una colección, casi siempre sale más barato comprar las cartas sueltas que perseguirlas sobre a sobre.'],
      ['list', ['Para abrir: Elite Trainer Box (ETB) o caja de sobres.', 'Para coleccionar: cartas sueltas en Cardmarket.', 'Para regalar o empezar: una ETB, porque trae fundas, dados y una caja para guardar las cartas.']],
      ['h', 'Mira el precio de referencia antes de pagar'],
      ['p', 'Busca el producto en Cardmarket y fíjate en el precio de tendencia, no en la oferta más barata. Ese es el precio real del mercado. Si alguien te lo ofrece muy por debajo, pregunta por qué.'],
      ['tip', 'Un precio un 20 % por debajo del mercado puede ser una ganga. Uno a mitad de precio casi nunca lo es.'],
      ['h', 'Paga siempre con protección'],
      ['p', 'En Wallapop, usa sus envíos. En Cardmarket, paga dentro de la web. Evita Bizum y transferencias a desconocidos: si algo sale mal, no podrás reclamar.'],
      ['h', 'Guarda bien lo que te salga'],
      ['p', 'Las cartas buenas, directas a una funda y luego a un toploader o a una carpeta de anillas sin anillas metálicas. Una esquina doblada puede bajar el valor de una carta a la mitad.'],
    ],
  },
  {
    id: 'caja-manipulada', img: 'ultraball', mins: 6, cat: 'Seguridad',
    title: 'Cómo saber si una caja está manipulada',
    intro: 'Las señales que delatan una caja abierta y vuelta a cerrar, y qué hacer si te llega una.',
    blocks: [
      ['p', 'Algunas personas abren cajas, sacan los sobres buenos o los cambian por otros, y vuelven a precintarlas. Es raro en tiendas serias, pero pasa en compras entre particulares.'],
      ['h', 'Antes de comprar'],
      ['list', ['Pide fotos de las cuatro esquinas del plástico y de la parte de abajo.', 'Desconfía si el vendedor tiene muchas cajas iguales y ninguna valoración.', 'Compara el precio con el de mercado: muy barato es la primera alarma.']],
      ['h', 'Cuando la tengas en la mano'],
      ['list', ['El plástico original va tenso y con los pliegues limpios. Si está arrugado, flojo o tiene restos de pegamento, sospecha.', 'Las costuras de calor del plástico deben ser finas y rectas.', 'Una caja que pesa poco o en la que algo se mueve de más merece una segunda mirada.']],
      ['tip', 'Graba un vídeo abriendo la caja desde el plástico. Si hay un problema, es tu mejor prueba para reclamar.'],
      ['h', 'Si crees que te han timado'],
      ['p', 'No la abras más. Haz fotos, abre una reclamación en la plataforma donde compraste y cuéntalo en el foro: a otros les puede pasar con el mismo vendedor.'],
    ],
  },
  {
    id: 'graduar-psa', img: 'zorua', mins: 7, cat: 'Valor',
    title: 'Cuándo compensa graduar en PSA',
    intro: 'Graduar cuesta dinero y tiempo. Con estas cuentas sabrás si tu carta vale la pena.',
    blocks: [
      ['p', 'Graduar es mandar tu carta a una empresa como PSA para que le pongan una nota del 1 al 10 y la sellen en una funda rígida. Una carta con un 10 puede valer muchas veces más que sin graduar. Una con un 8, a veces apenas nada más.'],
      ['h', 'La cuenta que tienes que hacer'],
      ['p', 'Precio con la nota que esperas, menos lo que cuesta graduar (unos 50 € por carta con envío desde Europa), menos el precio sin graduar. Si sale positivo y con margen, compensa.'],
      ['list', ['Zorua AR de 30th Celebration: 4,30 € sin graduar, unos 14 € con un 9 y 47 € con un 10.', 'Con un 9 pierdes dinero: 14 € menos 50 € de graduar.', 'Solo con un 10 ganas algo, y no es seguro que lo saque.']],
      ['tip', 'Antes de mandarla, escanéala en Shiro. La nota estimada no es oficial, pero te dice si el centrado o las esquinas ya descartan el 10.'],
      ['h', 'Qué mira PSA'],
      ['list', ['Centrado: que los bordes sean iguales por delante y por detrás.', 'Esquinas: sin blanco ni golpes.', 'Bordes: sin marcas ni astillas.', 'Superficie: sin rayas, huellas ni marcas de impresión.']],
      ['h', 'Mejor idea: esperar'],
      ['p', 'Si no tienes clara la nota, guarda la carta bien protegida. Puedes graduarla más adelante, cuando sube su precio o cuando juntes varias para ahorrar en envío.'],
    ],
  },
  {
    id: 'japonesas-espana', img: 'articuno', mins: 10, cat: 'Comprar',
    title: 'Comprar cartas japonesas desde España',
    intro: 'Por qué gustan tanto, dónde comprarlas y los impuestos que te encontrarás al importar.',
    blocks: [
      ['p', 'Las cartas japonesas tienen mejor calidad de impresión, sobres más baratos y sets que a veces nunca salen en inglés o español. Por eso cada vez más gente de aquí colecciona en japonés.'],
      ['h', 'Dónde comprar'],
      ['list', ['Cardmarket: hay vendedores europeos con stock japonés. No pagas aduanas.', 'Tiendas japonesas online: más baratas, pero con envío y aduana.', 'Tiendas físicas en España: cada vez más traen sobres japoneses.']],
      ['h', 'Aduanas e IVA'],
      ['p', 'Todo lo que compres fuera de la Unión Europea paga IVA al llegar, desde el primer euro. En España es el 21 %, y la empresa de transporte suele cobrar además una tasa por tramitarlo.'],
      ['tip', 'Suma siempre el 21 % y la tasa de la empresa de transporte al precio antes de decidir. Muchas veces Cardmarket acaba siendo más barato.'],
      ['h', 'Cómo leer una carta japonesa'],
      ['p', 'El número de la carta y el código del set están abajo a la izquierda, igual que en las inglesas. Con eso basta para identificarla. Si la escaneas en Shiro, te decimos qué carta es y su equivalente en inglés cuando lo hay.'],
    ],
  },
];

export const LEGAL = {
  aviso: {
    title: 'Aviso legal',
    blocks: [
      ['p', 'Este sitio web, Shiro, es propiedad de [nombre del titular], con NIF [NIF], domicilio en [dirección] y correo de contacto [correo]. Este aviso cumple con la Ley 34/2002 de Servicios de la Sociedad de la Información (LSSI).'],
      ['h', 'Web de fans'],
      ['p', 'Shiro es una web hecha por fans y no está afiliada, patrocinada ni respaldada por Nintendo, The Pokémon Company, Creatures Inc. ni GAME FREAK Inc. Pokémon y todos los nombres relacionados son marcas registradas de sus respectivos propietarios. Las imágenes de cartas son fotos de usuarios y se muestran solo para identificar cada carta.'],
      ['h', 'Precios y notas'],
      ['p', 'Los precios son orientativos y se calculan a partir de ventas públicas. Las notas de estado son una estimación automática y no sustituyen a una graduación oficial. No nos hacemos responsables de decisiones de compra o venta tomadas a partir de ellas.'],
      ['h', 'Contenido de los usuarios'],
      ['p', 'Cada usuario es responsable de lo que publica. Retiraremos cualquier contenido ilegal u ofensivo en cuanto lo sepamos. Puedes denunciarlo desde el propio contenido o escribiendo a [correo].'],
    ],
  },
  privacidad: {
    title: 'Política de privacidad',
    blocks: [
      ['p', 'Tratamos tus datos según el Reglamento General de Protección de Datos (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD).'],
      ['h', 'Qué datos guardamos'],
      ['list', ['Cuenta: nombre de usuario, correo y contraseña cifrada.', 'Colección: las cartas y fotos que subes.', 'Comunidad: tus publicaciones, respuestas y votos.', 'Pago, si te haces Pro: lo gestiona Stripe. Nosotros no vemos tu tarjeta.']],
      ['h', 'Para qué'],
      ['p', 'Para darte el servicio, mostrar tu colección y tus publicaciones, y cobrar la suscripción Pro. No vendemos tus datos ni los usamos para publicidad personalizada sin tu permiso.'],
      ['h', 'Tus derechos'],
      ['p', 'Puedes ver, corregir, descargar o borrar tus datos desde Ajustes, o escribiendo a [correo]. Si crees que no los tratamos bien, puedes reclamar ante la Agencia Española de Protección de Datos.'],
      ['h', 'Cuánto tiempo'],
      ['p', 'Mientras tengas la cuenta. Si la borras, eliminamos tus datos en un máximo de 30 días, salvo lo que la ley nos obligue a guardar, como las facturas.'],
    ],
  },
  cookies: {
    title: 'Política de cookies',
    blocks: [
      ['p', 'Usamos cookies propias para que inicies sesión y recordemos tus ajustes. Son necesarias y no se pueden desactivar.'],
      ['p', 'Si aceptas, usamos también cookies de analítica para saber qué páginas se visitan, y de publicidad para mostrar anuncios. Puedes cambiar tu elección cuando quieras desde el enlace «Cookies» del pie de página.'],
      ['list', ['Necesarias: sesión y preferencias.', 'Analítica: visitas anónimas.', 'Publicidad: anuncios de Google AdSense, solo si aceptas.']],
    ],
  },
};
