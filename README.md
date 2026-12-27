# Galletica · galletas a domicilio

Sitio web de **Galletica** ([@galleti_ca](https://www.instagram.com/galleti_ca/)): menú interactivo, carrito y pedido por mensaje directo de Instagram.

## Qué hace

- **Carrusel de sabores**: cada producto llena la pantalla con su color, con la palabra gigante detrás y migas flotando. Se mueve con las flechas, deslizando el dedo o con el teclado (← →).
- **Menú interactivo**: la misma tarjeta del menú impreso, con botones `+` / `−` para armar el pedido. El total se actualiza al momento.
- **Pedido por Instagram**: el pedido se guarda en el navegador. Al enviarlo, la web copia el mensaje (productos, total, nombre, dirección y referencias) y abre el chat de @galleti_ca para pegarlo y mandarlo. Si configuras un número, también aparece el botón de WhatsApp con el mensaje ya escrito.
- **Referencias**: muestra reseñas de clientes cuando las agregas (ver abajo). Mientras no haya, invita a dejar una por DM.
- **Pie de página**: el logo GCa hecho de migas que se apartan al pasar el cursor.

## Cambiar precios, productos, WhatsApp o reseñas

Todo está en [`assets/js/data.js`](assets/js/data.js). Edita ese archivo y la web se actualiza sola:

- `price`: precio de cada producto.
- `name`, `desc`, `unit`: nombre, descripción y unidad (por ejemplo `50 g`).
- `whatsapp`: código de país y número, solo dígitos (México: `'52155XXXXXXXX'`). Vacío = sin botón de WhatsApp.
- `reviews`: reseñas reales de clientes, por ejemplo:

```js
reviews: [
  { text: 'Los besitos están increíbles.', name: '@cliente', product: 'Besitos de nuez' },
],
```

Puedes editarlo directo en GitHub: abre el archivo, pulsa el lápiz, cambia el texto y guarda (*Commit changes*). GitHub Pages publica el cambio en uno o dos minutos.

## Ver la web en tu computadora

Es un sitio estático, sin instalación. Desde esta carpeta:

```bash
python3 -m http.server 8000
```

y abre <http://localhost:8000>.

## Estructura

```
index.html            página
assets/css/styles.css estilos
assets/js/data.js     menú, precios, WhatsApp y reseñas (lo que se edita)
assets/js/app.js      carrusel, menú, carrito y pedido
assets/js/crumbs.js   logo de migas (WebGL) del pie de página
assets/img/           logo, wordmark y renders 3D de los productos
assets/fonts/         tipografías (Unbounded, Manrope, JetBrains Mono)
tools/render/         generador de los renders 3D (three.js)
```

## Regenerar los renders 3D (opcional)

Las imágenes de `assets/img/3d/` se generan con modelos hechos en código (`tools/render/models.js`). Para volver a crearlas:

```bash
cd tools
npm install
npx playwright install chromium
npm run render
```

## Créditos

- Tipografías: [Unbounded](https://fonts.google.com/specimen/Unbounded), [Manrope](https://fonts.google.com/specimen/Manrope) y [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) (SIL Open Font License).
- Desplazamiento suave: [Lenis](https://github.com/darkroomengineering/lenis) (MIT).
- Renders 3D: [three.js](https://threejs.org/) (MIT).
