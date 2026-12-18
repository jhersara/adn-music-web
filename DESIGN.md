---
name: ADN Music
description: Academia de música online con maestros reales; casi negro, blanco cálido y un solo naranja.
colors:
  ink: "#070707"
  ink-soft: "#0d0d0d"
  surface: "#121212"
  surface-2: "#181818"
  surface-3: "#202020"
  paper: "#f7f4ee"
  muted: "#a8a39b"
  line: "rgb(247 244 238 / 0.14)"
  line-strong: "rgb(247 244 238 / 0.26)"
  brand: "#ff5a00"
  brand-hover: "#ff6c1b"
  brand-soft: "rgb(255 90 0 / 0.12)"
  on-brand: "#170800"
typography:
  display:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 10.5vw, 6rem)"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.04em"
    fontVariation: "'wdth' 112"
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(2.2rem, 6vw, 4.25rem)"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.04em"
    fontVariation: "'wdth' 112"
  title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.04em"
    fontVariation: "'wdth' 112"
  lead:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.01em"
rounded:
  md: "6px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  frame: "28px"
  panel: "32px"
  pill: "999px"
spacing:
  gutter-mobile: "1.25rem"
  gutter-desktop: "2rem"
  card: "1.75rem"
  row: "1.75rem"
  section: "6rem"
  section-md: "8rem"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem"
    height: "3rem"
  button-ghost-hover:
    backgroundColor: "{colors.surface}"
  button-light:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem"
    height: "3rem"
  button-light-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-sm:
    padding: "0 1.1rem"
    height: "2.5rem"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.paper}"
    rounded: "{rounded.3xl}"
    padding: "1.75rem"
  card-brand:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.3xl}"
    padding: "1.75rem"
  header:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.muted}"
    height: "5rem"
  icon-disc:
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    size: "2.75rem"
---

# Design System: ADN Music

## Overview

**Creative North Star: "El escenario apagado"**

ADN Music se ve como una sala a oscuras justo antes de que alguien empiece a tocar: un fondo casi negro (#070707), letra en blanco cálido, y un único foco naranja que marca dónde mirar. La identidad viene de la portada en producción y se conserva como compromiso de marca; esta versión la reconstruye limpia, sin añadir materiales nuevos.

La voz tipográfica es la de un cartel de concierto: Archivo en su peso máximo, ensanchado, en mayúsculas y con el interletrado cerrado, apilado en líneas casi pegadas. Todo lo demás es callado: texto de apoyo en gris cálido, líneas finas al 14 % del blanco, superficies que solo se distinguen por un escalón de tono. El naranja aparece poco y con intención: una palabra del titular, el botón principal, un icono, y una sola sección entera teñida.

La forma de la marca es la curva: botones de píldora, tarjetas muy redondeadas, discos circulares para iconos y para el sello «ADN». El aula en vivo se muestra dentro de marcos ladeados de línea fina, la huella de la identidad anterior. Rechaza la portada genérica de plataforma de cursos, lo infantil, lo corporativo y lo religioso.

**Key Characteristics:**
- Fondo casi negro con tonos escalonados, nunca gris medio.
- Un solo acento: naranja #ff5a00.
- Titulares Archivo 900, ancho 112 %, mayúsculas, -0.04em, interlineado 0.9.
- Píldoras, discos y tarjetas de 24px; nada con esquinas vivas.
- Líneas finas de blanco translúcido como estructura en lugar de sombras.

## Colors

Una paleta casi monocroma y cálida en la que el naranja es la única nota de color.

### Primary
- **Naranja escenario** (#ff5a00): botón principal, palabra destacada del titular, iconos de formato, enlaces de texto («Ver todo el catálogo»), anillo de foco, selección de texto, la tarjeta destacada y la sección «Cómo funciona» completa. Hover del botón: **Naranja encendido** (#ff6c1b).
- **Brasa** (rgb(255 90 0 / 0.12)): fondo del disco del maestro en el aula; solo como relleno tenue detrás de un borde naranja.
- **Tinta sobre naranja** (#170800): todo texto apoyado en naranja; al 80 % para párrafos y al 25 % para filetes dentro de la sección naranja.

### Neutral
- **Negro sala** (#070707): fondo de página, cabecera (al 85 % con desenfoque), menú móvil.
- **Negro tablas** (#0d0d0d): banda de formatos y cuerpo del aula en vivo; el primer escalón por encima del fondo.
- **Superficie** (#121212): tarjetas, cierre, leyenda flotante, hover del botón fantasma.
- **Superficie 2** (#181818) y **Superficie 3** (#202020): mosaicos de participantes y sus avatares; escalones internos de un componente.
- **Papel** (#f7f4ee): texto principal y botón claro.
- **Gris ceniza** (#a8a39b): subtítulos, párrafos de apoyo, navegación, pie.
- **Línea** (rgb(247 244 238 / 0.14)) y **Línea fuerte** (rgb(247 244 238 / 0.26)): bordes de tarjetas, divisiones de listas, borde de botón fantasma y de discos de icono.

### Named Rules
**The Un Solo Foco Rule.** El naranja es el único color con croma del sistema; ningún segundo acento, degradado de color ni tono de estado decorativo entra en una superficie pública.

**The Sección Naranja Rule.** Una página puede teñir de naranja una sola sección completa (en la portada, «Cómo funciona»); dentro de ella el texto pasa a #170800 y las divisiones a ese mismo tono al 25 %.

## Typography

**Display Font:** Archivo (variable, eje `wdth`), con system-ui y sans-serif como respaldo.
**Body Font:** Archivo, la misma familia en peso normal.

Una sola familia hace todo el trabajo; el contraste nace del peso y del ancho, no de mezclar tipos. La clase `.display` es la firma: 900, `font-stretch: 112%`, mayúsculas, -0.04em, interlineado 0.9 y `text-wrap: balance`.

### Hierarchy
- **Display** (900, clamp(2.25rem, 10.5vw, 6rem), 0.9, -0.04em): solo el titular de portada, dos frases con salto de línea.
- **Headline** (900, clamp(2.2rem, 6vw, 4.25rem), 0.9, -0.04em): títulos de sección; el cierre y «Cómo funciona» suben a clamp(2.4rem, 7vw, 5rem) y clamp(2.4rem, 6.5vw, 4.75rem).
- **Title** (900, 2rem, 0.9, -0.04em): títulos de tarjeta; los nombres de instrumento usan clamp(1.6rem, 3.6vw, 2.4rem) y los pasos clamp(1.5rem, 3.2vw, 2.25rem), siempre con `.display`.
- **Lead** (400, 1.125rem móvil / 1.25rem escritorio, 1.55): subtítulo de portada, medida máxima 34rem.
- **Body** (400, 1rem, 1.55): párrafos; en tarjetas 15px y en listas 0.875rem, en gris ceniza.
- **Label** (800, 0.875rem, -0.01em): botones; 13px para navegación, pie y leyendas; títulos de formato en 800 a 1rem.

### Named Rules
**The Cartel Rule.** Todo titular de sección o tarjeta usa `.display`; un titular sin mayúsculas o en peso menor a 900, no pertenece a este sistema.

## Layout

Contenedor único `.container-page`: min(1180px, 100% - 2.5rem), que pasa a 100% - 4rem desde 768px. Ritmo vertical de sección de 6rem (8rem desde `md`); las secciones que siguen a otra del mismo fondo solo llevan padding inferior para no duplicar el aire. Títulos de sección y su texto de apoyo se componen en rejilla asimétrica 1.4fr / 1fr con el párrafo alineado abajo y a la derecha; el héroe usa 1.2fr / 1fr y «Cómo funciona» 1fr / 1.3fr. Separación título–contenido de 3rem; tarjetas en rejillas de 1rem de hueco (2 o 3 columnas desde `md`). Listas de catálogo y pasos son filas divididas por línea fina, sin tarjeta, con 1.5–1.75rem de alto de fila. Breakpoints: los de Tailwind (`sm` 640px, `md` 768px, `lg` 1024px); la cabecera mide 4rem y 5rem desde `md`. Ancho mínimo de página 320px.

## Elevation & Depth

El sistema es plano con capas tonales: la profundidad viene de escalones de gris (#070707 a #202020) y de líneas translúcidas, no de sombras. Hay dos excepciones contadas.

**Shadow Vocabulary**
- **Halo naranja** (`0 10px 28px -10px rgb(255 90 0 / .55)`): solo bajo el botón principal; lo convierte en la fuente de luz de la pantalla.
- **Sombra de escenario** (`0 30px 80px -20px rgb(0 0 0 / .8)`): solo bajo el panel del aula en vivo, para despegarlo de sus marcos.

La cabecera fija usa vidrio oscuro (#070707 al 85 % con `backdrop-blur-md`), sin sombra, separada por una línea inferior.

### Named Rules
**The Línea Antes Que Sombra Rule.** Para separar o agrupar, primero un borde de 1px en Línea o Línea fuerte; una sombra nueva necesita una razón tan concreta como las dos del vocabulario.

## Shapes

Todo es curvo. Píldora completa (999px) para botones, chips de estado y discos de icono (44px de diámetro en listas, 36px en controles, 40px para el botón de menú). Tarjetas a 24px, el panel de cierre a 32px, el aula a 26px con marcos de 28px, superficies internas a 16px y 12px, etiquetas superpuestas a 6px. Bordes siempre de 1px; el borde discontinuo (Línea fuerte) se reserva para contenido que aún no existe, como el bloque de maestros.

### Named Rules
**The Marco Ladeado Rule.** La pieza protagonista se presenta dentro de dos marcos vacíos del mismo radio, uno girado +3° a +5° en línea naranja al 35 % y otro -2° a -3° en Línea; es la huella de la identidad anterior y no se usa en tarjetas comunes.

## Components

### Buttons
Píldoras pesadas y compactas que dicen la acción en una línea.
- **Forma:** 3rem de alto (2.5rem en `btn-sm`), padding horizontal 1.4rem (1.1rem), radio 999px, texto 800 a 0.875rem (0.8125rem), icono de 18px separado 0.75rem.
- **Primario:** naranja con texto #170800 y halo naranja; hover a #ff6c1b y sube 2px.
- **Fantasma:** transparente, borde Línea fuerte, texto Papel; hover con borde Papel y fondo Superficie.
- **Claro:** fondo Papel, texto Negro sala; hover invierte a Negro sala con texto Papel. Se usa en el cierre, sobre Superficie.
- **Estados:** activo escala a 0.98; foco con anillo naranja de 2px a 3px de distancia; transiciones de 0.2–0.25s con `cubic-bezier(0.16, 1, 0.3, 1)`.

### Enlaces de texto
Naranja, 0.875rem en 700, con flecha diagonal de 16px; subrayado solo en hover (offset 0.2em).

### Cards
- **Tarjeta:** Superficie, borde Línea, radio 24px, padding 1.75rem (2rem en programas), título `.display` de 2rem y texto en gris ceniza.
- **Tarjeta destacada:** la misma, en naranja con texto #170800; una por grupo, en la última posición.
- **Panel de cierre:** Superficie, borde Línea, radio 32px, padding 2rem / 3.5rem, titular grande a la izquierda y botones abajo a la derecha.
- **Pendiente:** borde discontinuo Línea fuerte, sin fondo, para anunciar contenido futuro sin inventarlo.

### Filas de catálogo
Lista dividida por líneas: nombre en `.display`, nota en gris ceniza, y a la derecha un disco de 44px con flecha. En hover el nombre pasa a naranja y el disco se llena de naranja y gira 45° (0.3s).

### Navigation
Cabecera fija de vidrio oscuro con la marca a la izquierda, enlaces de 13px en gris ceniza (hover a Papel) y el botón primario pequeño «Comenzar». En móvil, un disco de 40px abre un menú a pantalla completa sobre Negro sala con enlaces `.display` de 1.875rem separados por línea y un botón primario al final. Pie sobrio de 13px en gris ceniza.

### Marca
Disco de 32px con borde naranja al 70 % y «ADN» en 8px 900 naranja, seguido de «ADN MUSIC» en 15px 900, mayúsculas, -0.03em; el disco gira -12° en hover.

### Aula en vivo (componente firma)
Panel Negro tablas de radio 26px con borde Línea fuerte y sombra de escenario, dentro de dos marcos ladeados. Contiene un chip «En vivo» con punto naranja pulsante, el escenario principal con el disco del maestro (borde naranja al 50 % sobre Brasa) y una onda de 16 barras naranjas animadas, tres mosaicos de participantes en Superficie 2, y una fila de controles en discos de 36px con uno solo activo en naranja. Lo acompañan un sello circular de 112px «ADN MUSIC» y una leyenda flotante en Superficie.

## Do's and Don'ts

### Do:
- **Do** usar #070707 como fondo y subir de a un escalón (#0d0d0d, #121212, #181818, #202020) para agrupar.
- **Do** reservar #ff5a00 para la acción principal, una palabra del titular, iconos de apoyo y como máximo una sección teñida por página.
- **Do** escribir todo titular con `.display` (Archivo 900, ancho 112 %, mayúsculas, -0.04em, interlineado 0.9).
- **Do** usar píldoras de 999px para cada botón y discos circulares para cada icono suelto.
- **Do** separar con bordes de 1px en rgb(247 244 238 / 0.14) o 0.26 antes de pensar en sombra.
- **Do** usar el borde discontinuo para mostrar honestamente lo que todavía no existe.

### Don't:
- **Don't** añadir un segundo color de acento, degradados de color ni fondos con croma distinto del naranja.
- **Don't** usar sombras fuera del halo del botón primario y la sombra de escenario del aula.
- **Don't** poner esquinas vivas o radios menores a 6px en superficies visibles.
- **Don't** mezclar otra familia tipográfica ni usar titulares en caja baja o en pesos ligeros.
- **Don't** inventar cursos, maestros, testimonios o cifras para llenar una sección.
- **Don't** usar los marcos ladeados fuera de la pieza protagonista de una página.

## Movimiento

Librerías: GSAP 3 (con ScrollTrigger y SplitText), Lenis para el scroll suave y dos componentes de React Bits (`src/components/react-bits/`: SplitText y AnimatedContent, licencia MIT + Commons Clause).

- **Entrada de la portada** (`src/components/home/hero.tsx`): el titular sube línea por línea (`expo.out`, 0.9 s, 90 ms entre líneas); después aparecen el texto y los botones, y el aula en vivo llega a los 0.2 s. En escritorio (≥1024 px), el aula hace un parallax suave de -12 %.
- **Titulares de sección**: React Bits SplitText, palabra por palabra, suben 28 px (0.8 s, 45 ms entre palabras), una sola vez.
- **Bloques y listas**: React Bits AnimatedContent, suben 24 a 40 px (0.7 s, `expo.out`) con 60 a 120 ms entre elementos, una sola vez.
- **Scroll**: Lenis (1.05 s, curva cuártica), sincronizado con el reloj de GSAP; los anclajes compensan 80 px por el header; se pausa con el menú móvil abierto.
- **Movimiento reducido**: sin Lenis, sin entradas ni parallax; todo el contenido aparece directamente.
- Nada se anima en interacciones frecuentes (menú, botones): ahí solo hay transiciones de color cortas.
