# GitHub Wrapped

Tu año en GitHub, contado en tarjetas. Escribe un usuario y verás sus contribuciones, su mejor racha, sus lenguajes y su perfil del año.

![Tarjeta con el total de contribuciones y el calendario del año](docs/captura.png)

## Pruébalo

Descarga el proyecto y abre `index.html` en el navegador. No hay nada que instalar.

También puedes enlazar directamente a un resumen añadiendo el usuario al final de la dirección: `index.html#octocat`.

De enero a octubre se muestra el año anterior; en noviembre y diciembre, el año en curso.

## De dónde salen los datos

| Dato | Origen |
|---|---|
| Perfil, repos, pull requests e issues | [API pública de GitHub](https://docs.github.com/es/rest) |
| Calendario de contribuciones | [github-contributions-api](https://github.com/grubersjoe/github-contributions-api), un servicio externo |

El nombre de usuario que escribes se envía a esos dos servicios. La web no tiene servidor propio, y los resultados solo se guardan en tu navegador hasta que cierras la pestaña.

### Limitaciones

- GitHub permite 60 consultas por hora sin iniciar sesión. Cada usuario nuevo gasta al menos dos.
- Los lenguajes se cuentan por el lenguaje principal de cada repo activo, no por líneas de código.
- Las estrellas son las que hay ahora, no las ganadas durante el año.
- Se leen como máximo los 500 repos con actividad más reciente.

## Cómo está hecho

HTML, CSS y JavaScript, sin dependencias.

- `js/api.js`: descarga los datos y gestiona los errores
- `js/stats.js`: calcula rachas, meses, lenguajes y perfil
- `js/slides.js`: dibuja las tarjetas y los gráficos
- `js/app.js`: formulario y navegación

Para pasar los tests hace falta Node.js 20 o posterior:

```
node --test tests/
```

## Próximos pasos

- [ ] Descargar el resumen como imagen
- [ ] Comparar dos usuarios
- [ ] Versión en inglés

Proyecto personal, sin relación con GitHub.
