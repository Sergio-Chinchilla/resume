# CV de Sergio Chinchilla Córdoba: web, LaTeX i PDF

El mateix currículum en tres formats. **Han de dir sempre el mateix.**

| Format | Fitxer | Idiomes |
|---|---|---|
| Web (GitHub Pages) | `index.html` | català, castellà, anglès |
| LaTeX | `CV_SergioChinchilla_{CA,ES,EN}.tex` (necessiten `foto.png`) | un fitxer per idioma |
| PDF | `CV_SergioChinchilla_{CA,ES,EN}.pdf` | un fitxer per idioma |

La web s'obre en català si el visitant no ha triat cap altre idioma, i baixa el PDF de l'idioma actiu.

## Regla principal

Cada vegada que s'afegeix, es canvia o s'elimina contingut (projectes, articles, docència, premis, dates, estats de publicació...), s'actualitzen **els tres formats en el mateix commit**:

1. **Web**: edita `index.html`, en els tres idiomes.
2. **LaTeX**: edita els tres `.tex` (CA, ES, EN).
3. **PDF**: recompila'ls tots tres a partir del `.tex`. No els editis mai per cap altra via.
4. Executa `python tools/comprova.py`. Ha de dir «Tot quadra».
5. Obre el PDF i la web i mira'ls: cada PDF ha de cabre en **una pàgina** i cap línia no pot sortir del marge.

Si un canvi no es pot fer en algun dels tres (per exemple, no hi ha LaTeX instal·lat), digues-ho clarament. No donis la feina per acabada ni facis commit amb els formats desquadrats.

No inventis dades. Si falta un any, una revista o un estat, pregunta-ho.

## Compilar el PDF

```
pdflatex CV_SergioChinchilla_CA.tex
pdflatex CV_SergioChinchilla_CA.tex
```

I el mateix amb `_ES` i `_EN`. Cal executar-ho dues vegades, perquè la capçalera es col·loca a la segona. Si no hi ha LaTeX: `winget install MiKTeX.MiKTeX`.

## On va cada cosa

| Contingut | `index.html` | `.tex` |
|---|---|---|
| Article | `<li>` nou dalt de tot de `#publicacions` | `\pub{Autors}{Títol}{Revista}{Estat}` |
| Projecte | `<li>` nou a `#projectes` | `\entry{Títol}{Dates}{Institució}{Descripció}`; si encara no existeix, crea `\mainsection{Projectes}` |
| Feina o beca | `<li class="filet entrada">` a `#recerca` | `\entry` a «Experiència en recerca» |
| Assignatura | `<li>` a `.assignatures` | `\item` a «Docència» |
| Estudis | `<li>` a `#formacio` | columna lateral, «Formació» |
| Premi | `<li>` a `.premis` | columna lateral, «Premis» |
| Competència | `<dd>` a `.competencies` | `\tag{...}` |

El nom d'en Sergio va sempre en negreta a la llista d'autors: `<b>S. Chinchilla</b>` i `\textbf{S. Chinchilla}`.

Els projectes del GILab només s'hi afegeixen quan ja són públics.

### Textos en tres idiomes

Cada text traduïble són tres `span` seguits; el CSS mostra el que toca. No n'hi pot faltar cap:

```html
<span class="t" lang="ca">Enviat</span><span class="t" lang="es">Enviado</span><span class="t" lang="en">Submitted</span>
```

Els títols d'articles i revistes no es tradueixen: van una sola vegada, amb `lang="en"`.

## Privacitat

El repositori és públic. **No hi posis mai el telèfon** ni cap altra dada personal que no sigui ja a la web (ni a l'HTML, ni al `.tex`, ni al PDF).

## Web

HTML, CSS i JavaScript sense dependències ni compilació. GitHub Pages publica l'arrel de `main` a <https://sergio-chinchilla.github.io/resume/>.
Per veure-la en local: `python -m http.server` i obre `http://localhost:8000` (també funciona obrint `index.html` amb doble clic; per això els scripts són clàssics amb `defer` i no mòduls ES, que amb `file://` es bloquegen).

- `css/web.css`: estils. Els colors són variables a `:root` (fosc) i `[data-tema=clar]`; en hexadecimal de 6 xifres, perquè el shader els llegeix.
- `js/gravat.js`: el shader (fons de corbes i objecte 3D). Hi ha un programa WebGL2 per forma i es compilen en segon pla. No els ajuntis en un de sol: compilar-lo bloquejava la pàgina 23 segons.
- `js/web.js`: idioma, tema, dock, targeta, llista de publicacions, secció activa i controls del shader.
- `foto.png`: es mostra sencera, amb el fons original, dins la targeta de la portada. No la retallis.
- `img/portada.jpg`: imatge que surt en compartir l'enllaç.

### Criteris de disseny

- Blau marí de base i taronja només com a accent (llum del shader, enllaços, botó, element actiu). Cap altre color.
- Brygada 1918 per a títols i Schibsted Grotesk per a text, allotjades a `fonts/`.
- L'objecte 3D gravat és la peça principal. Cada secció en tria la forma amb `data-forma`: 0 cervell, 1 llibre, 2 cervell en llesques, 3 tetera, 4 comandament, 5 birret, 6 sobre.
- El shader només té dos controls: «Clica'm!» (tècnica i valors a l'atzar) i la pausa, que cal mantenir per accessibilitat.
- El fons no ha de competir mai amb el text: darrere de la columna de text les corbes queden molt atenuades, i en mode clar, a més, difuminades.
- La capçalera és un dock amb magnificació (a baix en mòbil). La foto va en una targeta que s'inclina amb el punter. No hi ha més targetes ni ombres.
- Seccions compactes: han de funcionar amb més de 10 articles. A partir de 6, `web.js` plega la resta darrere d'un botó.
- To tècnic i concret, sense frases emocionals.
- Accessibilitat WCAG AA: contrast, teclat, focus visible, i `prefers-reduced-motion` respectat. Comprova sempre els dos temes i una amplada de mòbil (390 px).
