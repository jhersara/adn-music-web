# ADN Music: guía rápida del logo

## La idea

«ADN» con letras propias. El hueco de la **D** es un **botón de reproducir**: la música está en tu ADN, y las clases son online.

## Piezas (carpeta `final/`)

| Pieza | Archivo | Cuándo usarla |
|---|---|---|
| Logotipo horizontal | `adn-wordmark-on-dark.svg` / `-on-light.svg` | Cabecera, pie, documentos, certificados. Es la versión principal. |
| Logotipo de una sola tinta | `adn-wordmark-black.svg` / `-paper.svg` / `-orange.svg` | Impresión de un color, sellos, grabados. |
| Apilado | `adn-stacked-*.svg` | Espacios cuadrados o verticales: afiches, portada de redes. |
| Símbolo | `adn-symbol.svg` (+ `-black`, `-paper`) | Foto de perfil en redes, sellos, marcas de agua. |
| Símbolo pequeño | `adn-symbol-small*.svg` | Por debajo de 48 px: favicon y avatar diminuto. Usa solo la D con play. |
| Ícono de app | `adn-app-icon.svg` y `web/` | Pantalla de inicio del celular y app instalada. |

## Colores

| Nombre | HEX | RGB | Uso |
|---|---|---|---|
| Naranja ADN | `#FF5A00` | 255 · 90 · 0 | Símbolo, play, botones principales |
| Tinta | `#070707` | 7 · 7 · 7 | Fondo de la marca, texto sobre claro |
| Papel | `#F7F4EE` | 247 · 244 · 238 | Texto sobre oscuro, fondos claros |

- Sobre fondo oscuro: letras en papel y play en naranja.
- Sobre fondo claro: letras en tinta y play en naranja.
- En una sola tinta, el play queda calado (es un hueco), así que la idea se mantiene.

## Tipografía

- Las letras son **Archivo** (peso 900, ancho 112 %), la misma de los titulares del sitio, convertida a trazos.
- La D es dibujada a mano.
- Archivo tiene licencia SIL Open Font License, que permite usarla en el logo.

## Espacio libre y tamaños mínimos

- **Espacio libre:** alrededor del logotipo, deja como mínimo la altura de la «D». En el símbolo, deja ¼ del diámetro del círculo.
- **Logotipo horizontal:** como mínimo 12 px de alto en pantalla y 4 mm en impresión.
- **Símbolo completo («ADN»):** como mínimo 48 px. Por debajo, usa el símbolo pequeño (solo la D con play).

## No hacer

- No cambiar la tipografía ni rellenar el play con otro color que no sea el naranja o el mismo color de las letras.
- No estirar, inclinar, rotar ni poner sombras o degradados.
- No poner el símbolo naranja sobre fondos naranjas o rojos ni sobre fotos con mucho ruido.
- No separar la «D» del resto, salvo en el símbolo pequeño ya diseñado.

## En el sitio

| Pieza | Ubicación |
|---|---|
| Componentes | `src/components/brand.tsx` (`Brand`, `Wordmark`, `BrandMark`) |
| Trazos del logo | `src/components/brand-paths.ts`, generado; no se edita a mano |
| Íconos | `src/app/favicon.ico`, `src/app/icon.svg`, `src/app/apple-icon.png` |
| Manifest | `src/app/manifest.ts` y `public/icon-192.png`, `public/icon-512.png`, `public/maskable-512.png` |

## Regenerar

Usa `source/gen_kit.py`. Regenera todos los SVG a partir de la fuente ya instanciada (`source/archivo-900-112.ttf`):

```powershell
python brand/logo/source/gen_kit.py brand/logo/final
```

## Pendiente

- Antes de registrar la marca, conviene hacer una búsqueda en la SIC (Superintendencia de Industria y Comercio). Este diseño no tiene verificación legal.
