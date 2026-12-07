# Control de distribución · Motomundo / Ultramotor

Dashboard web del área de Distribución: despacho, transporte y fill rate. Se publica con GitHub Pages y guarda los días registrados en una hoja de Google.

## Cómo funciona

- **La página** (`index.html` y los `.js`) se sirve desde GitHub Pages. Cualquiera con el enlace la abre y registra datos, sin cuenta.
- **Los datos** se guardan en la pestaña `Registros` de una hoja de Google, un día por fila, a través de una Aplicación web de Apps Script (`apps-script/Codigo.gs`).
- **El diseño** solo lo cambia quien puede escribir en este repositorio.

## Conectar la hoja de Google (una sola vez)

1. Abre la hoja [DATA DASHBOARD](https://docs.google.com/spreadsheets/d/1uMQZwVjwrB3h6B3AEc2J0cGl5Ht57slBgDL-KydkJek/edit) (su ID ya está en `Codigo.gs`; la primera vez su pestaña vacía pasa a llamarse `Registros`).
2. En la hoja: **Extensiones > Apps Script**. Borra lo que trae `Código.gs` y pega el contenido de `apps-script/Codigo.gs`. Guarda.
3. **Implementar > Nueva implementación > Aplicación web**. Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**. Implementar y autorizar.
4. Copia la URL que termina en `/exec` y pégala en `config.js`, en `window.MM_API`.

Si cambias `Codigo.gs` después, usa **Implementar > Administrar implementaciones > Editar > Nueva versión** para que la URL siga siendo la misma.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `index.html`, `estilos.css` | Estructura y diseño de la página |
| `config.js` | URL de la Aplicación web de Apps Script |
| `conexion.js` | Lee y guarda los días en la hoja de Google |
| `dash.js` | Motor de datos, cálculos y dibujos |
| `calc.js`, `draw.js`, `graficos.js` | Indicadores, gráficos y pestaña Gráficos |
| `captura.js`, `ui.js` | Registrar datos, Historial y navegación |
| `datos.js` | Datos de ejemplo (se muestran mientras no haya días registrados) y catálogo de indicadores |
| `img/` | Logos de Motomundo, Ultramotor y marcas |
