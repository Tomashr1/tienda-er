# Tienda E/R

Tienda web estática de E/R: ropa, bolsos, gafas y perfumes de marca. Está hecha solo con HTML, CSS y JavaScript, no necesita servidor y se puede publicar gratis en GitHub Pages.

```
index.html               página principal (logo, banner, buscador, filtros, catálogo y ficha)
styles.css               diseño (colores planos, pensado primero para el celular)
app.js                   buscador, filtros, ficha con galería y botón "Lo quiero"
products.json            catálogo (lo genera el script)
img/                     fotos de productos + compartir.jpg (imagen para WhatsApp/Instagram)
scripts/build-products.py  genera products.json desde el Excel
favicon.svg, robots.txt, sitemap.xml, .nojekyll
```

> **Importante:** nunca subas el Excel al repositorio. El archivo `.gitignore` ya bloquea los archivos `.xlsx` y `.xls`. El catálogo publicado solo trae marca, nombre, categoría, talla, código, unidades, precio de venta, estado y fotos. No trae costos, precios de compra, ganancias, tasas de cambio ni números de factura.

---

## 1. Verla en tu computador

El catálogo se carga desde `products.json`, así que si abres `index.html` con doble clic no va a funcionar. Ábrela con un servidor local:

```bash
cd er-tienda
python3 -m http.server 8000
```

Luego entra a <http://localhost:8000>.

---

## 2. Actualizar el catálogo desde el Excel

1. Instala lo que necesita el script (solo la primera vez):
   ```bash
   pip install openpyxl
   ```
2. Ejecuta el script con tu Excel:
   ```bash
   python3 scripts/build-products.py "/ruta/a/Facturas.xlsx"
   ```

Qué hace el script:

- Lee solo la hoja **"Facturas"** y solo las columnas **Marca, Artículo, Código, Cantidad** y **Precio x2 en pesos**. El resto de columnas no se leen.
- Ignora las filas de subtotales, totales y resumen, y las filas sin precio.
- Redondea el precio hacia arriba al siguiente múltiplo de $5.000. Por ejemplo, $731.200 queda en $735.000.
- Si un código aparece en varias facturas, suma las unidades.
- Asigna una categoría automática según el nombre (Bolsos, Gafas, Perfumes, etc.) y saca la talla cuando el artículo dice "talla 40R" u "OS".
- **Conserva tus cambios hechos a mano:** si en `products.json` corregiste el nombre, la categoría, la talla, la marca, el estado o las fotos de un producto, eso se mantiene la próxima vez (se busca por código). Solo cambian las unidades y el precio.
- Si quieres empezar de cero, agrega `--reset`.

Los productos con 0 unidades o sin fotos se quedan en `products.json`, pero no se muestran en la tienda. Apenas un producto tiene su primera foto (subida al Inventario o puesta en `img/`), aparece solo. Para volver a mostrar también los que no tienen foto, en `app.js` quita `&& p.fotos.length > 0` del filtro de carga.

### Editar un producto a mano

Abre `products.json` con cualquier editor de texto. Cada producto se ve así:

```json
{
 "id": "p008",
 "marca": "Tory Burch",
 "nombre": "Backpack negro (Black)",
 "categoria": "Bolsos",
 "talla": "Única",
 "codigo": "197865378723",
 "unidades": 2,
 "precio": 975000,
 "estado": "Por llegar",
 "fotos": ["img/197865378723-1.jpg", "img/197865378723-2.jpg"]
}
```

- `estado`: escribe `"Disponible"` cuando ya tengas el producto en tus manos, o `"Por llegar"` si todavía no ha llegado.
- `categoria`: usa una de estas: Bolsos, Gafas, Perfumes, Relojes, Zapatos, Chaquetas y abrigos, Buzos y sacos, Polos y camisas, Camisetas, Jeans y pantalones, Vestidos, Medias y ropa interior, Otros.

---

## 3. Agregar fotos

1. Las fotos deben ser verticales en formato **4:5**, por ejemplo de 1200 × 1500 px, en JPG o WEBP y de menos de 300 KB cada una. Para comprimirlas puedes usar <https://squoosh.app>.
2. Ponles de nombre **el código del producto**, con un número si son varias:
   ```
   img/197865378723-1.jpg   (la primera es la portada)
   img/197865378723-2.jpg
   img/197865378723-3.jpg
   ```
3. Vuelve a ejecutar el script. Encuentra las fotos solo y las agrega a `products.json`.
   Si no quieres ejecutar el script, escribe las rutas a mano en el campo `fotos`.

Mientras un producto no tenga foto, la tienda muestra un recuadro de color plano con el nombre de la marca.

---

## 4. Publicar gratis en GitHub Pages

1. Crea una cuenta en <https://github.com> si no tienes una.
2. Arriba a la derecha toca **+ → New repository**. Ponle un nombre, por ejemplo `tienda-er`, déjalo **Public** y dale **Create repository**.
3. Sube los archivos de esta carpeta: en el repositorio toca **Add file → Upload files** y arrastra todo el contenido de `er-tienda` (el Excel no). Luego dale **Commit changes**.
   - También puedes subirlos con Git:
     ```bash
     git init
     git add .
     git commit -m "Tienda E/R"
     git branch -M main
     git remote add origin https://github.com/TU-USUARIO/tienda-er.git
     git push -u origin main
     ```
4. En el repositorio entra a **Settings → Pages**. En **Source** elige **Deploy from a branch**, en **Branch** elige `main` y la carpeta `/ (root)`, y dale **Save**.
5. En uno o dos minutos la tienda queda publicada en `https://TU-USUARIO.github.io/tienda-er/`.

Para actualizarla, sube los archivos que cambiaste (`products.json` y las fotos nuevas de `img/`). Los cambios aparecen en un par de minutos.

---

## 5. Conectar tu dominio (.com o .co)

1. **Compra el dominio**, por ejemplo `ertienda.co` o `ertienda.com`, en un registrador como Namecheap, GoDaddy, Cloudflare o un registrador .co.
2. **En GitHub:** ve a **Settings → Pages → Custom domain**, escribe `www.tudominio.com` y dale **Save**. GitHub crea un archivo `CNAME` en el repositorio.
3. **En el registrador**, en la sección de DNS, crea estos registros:

   | Tipo  | Nombre / Host | Valor                  |
   |-------|---------------|------------------------|
   | CNAME | `www`         | `TU-USUARIO.github.io` |
   | A     | `@`           | `185.199.108.153`      |
   | A     | `@`           | `185.199.109.153`      |
   | A     | `@`           | `185.199.110.153`      |
   | A     | `@`           | `185.199.111.153`      |

   Borra los registros A o CNAME que el registrador haya puesto por defecto para `@` y `www`.
4. Espera a que se propague el DNS. Puede tardar desde minutos hasta 24 horas. Luego vuelve a **Settings → Pages** y marca **Enforce HTTPS**.
5. **Reemplaza `https://TU-DOMINIO.com/` por tu dominio real** en `index.html` (canonical, og:url, og:image y el bloque JSON-LD), en `robots.txt` y en `sitemap.xml`. Con eso, los enlaces que compartas en WhatsApp e Instagram muestran la imagen y el texto correctos.

> Para que WhatsApp muestre la imagen, la dirección de `og:image` tiene que ser completa (con `https://`). Si todavía no tienes dominio, usa temporalmente `https://TU-USUARIO.github.io/tienda-er/img/compartir.jpg`.

---

## 6. SEO y compartir

- `index.html` ya trae el título, la descripción, la imagen para compartir (`img/compartir.jpg`, de 1200 × 630), las etiquetas Open Graph que usan WhatsApp, Instagram y Facebook, y los datos de la tienda en formato schema.org.
- Cada producto tiene su propio enlace: `https://tudominio.com/#p008` abre directamente la ficha de ese producto. Sirve para pegarlo en la bio de Instagram, en historias o en un chat.
- Si WhatsApp sigue mostrando una vista previa vieja, pega el enlace en <https://developers.facebook.com/tools/debug/> y toca **Scrape Again**.
- Cuando tengas el dominio, registra la tienda en Google Search Console (<https://search.google.com/search-console>) y envía `sitemap.xml`.

---

## 7. Sincronización con el Inventario (todas las noches)

Las ventas, lo recibido y las fotos se manejan en el artefacto **"Inventario de ropa"** de Claude. Una tarea programada de Claude lo lee cada noche y actualiza la tienda:

- **Unidades:** pone las compradas menos las vendidas. Lo agotado deja de mostrarse.
- **Estado:** pone "Disponible" si hay unidades en mano sin vender y "Por llegar" si no.
- **Datos:** copia el nombre, la talla y la categoría corregidos.
- **Fotos:** copia las fotos subidas al inventario a `img/inv-…jpg`. La portada va primero. Si borras una foto en el inventario, también sale de la tienda.

Nunca copia costos, ganancias, clientes, cuotas ni notas.

Archivos que usa:

- `scripts/sync-inventario.py`: hace la sincronización.
- `scripts/compras.json`: unidades compradas por producto. Lo escribe `build-products.py`.
- `scripts/vendidos.json`: ventas según el inventario. `build-products.py` las respeta al volver a leer el Excel.

---

## 8. Carrito de compras

Cada producto tiene un botón **Añadir**. El carrito (ícono junto a "Pedidos por WhatsApp") muestra los productos, la cantidad (hasta las unidades disponibles) y el total. **Comprar todo por WhatsApp** abre un solo mensaje con la lista, las referencias y el total.

El carrito se guarda en el navegador del cliente: no hay pagos en línea ni datos guardados en un servidor. Si un producto se vende mientras está en un carrito, sale solo la próxima vez que el cliente abra la tienda.

## 9. Cambios rápidos

| Qué quieres cambiar | Dónde |
|---|---|
| Número de WhatsApp | `app.js` (`const WHATSAPP`) y los enlaces `wa.me` de `index.html` |
| Mensaje de "Lo quiero" | `app.js`, función `waLink` |
| Mensaje del carrito | `app.js`, función `waCarrito` |
| Rangos de precio | `app.js`, `RANGOS` |
| Orden de las categorías | `app.js`, `CATEGORIAS` (y en `scripts/build-products.py` las palabras clave de cada una) |
| Colores | `styles.css`, al inicio (`:root`) |
| Textos del banner | `index.html`, sección `banner` |
