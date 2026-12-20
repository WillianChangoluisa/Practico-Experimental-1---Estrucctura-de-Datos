# Agenda telefónica

Aplicación de una sola página construida con HTML, JavaScript orientado a objetos y Tailwind CSS. Requiere Python 3 (sin paquetes adicionales) para guardar los cambios en un archivo persistente de este equipo.

## Ejecutar la agenda

Desde esta carpeta ejecuta `python main.py` y abre `http://127.0.0.1:8765/`. La página carga los contactos guardados en `.agenda-data/contacts.json` y escribe cada alta, edición o eliminación en ese archivo antes de confirmar el cambio. No abras `index.html` directamente ni uses un servidor estático, porque esos modos no proporcionan el almacenamiento persistente del servidor.

## Funcionalidades

- Agregar, editar y eliminar contactos.
- Guardar nombre, teléfono, correo, categoría, edad y condición de favorito.
- Filtrar por Familia, Trabajo, Favoritos, Desconocidos o EMERGENCIA, buscar y mostrar los contactos agrupados por categoría.
- Iniciar un mensaje de WhatsApp a cualquier contacto con una de cuatro plantillas de mensajes rápidos.
- Llamar desde el directorio a contactos de emergencia; sus números de emergencia de Quito usan ECU 911.
- Consultar el reporte matricial de contactos por categoría cruzado con favorito sí/no y sus totales.
- Cargar diez contactos de ejemplo y siete contactos de emergencia de Quito la primera vez que se abre la agenda. Los contactos de emergencia también se agregan una sola vez a agendas que ya tenían datos guardados.
- Guardar los datos en el archivo local `.agenda-data/contacts.json` y mantener una copia en `localStorage` del navegador.

## Estructura de datos con matrices

La matriz de contactos se almacena como filas de siete columnas, siempre en este orden:

| Índice | Dato | Tipo |
|---|---|---|
| 0 | Identificador | texto |
| 1 | Nombre | texto |
| 2 | Teléfono | texto |
| 3 | Correo electrónico | texto |
| 4 | Categoría | texto |
| 5 | Edad | número entero |
| 6 | Es favorito | booleano |

Ejemplo de una fila: `["id-1", "Ana Pérez", "+593 99 123 4567", "ana@correo.com", "Familia", 25, true]`.

La matriz completa se serializa en `.agenda-data/contacts.json`; `localStorage` conserva una copia del navegador. `ContactRepository` administra las filas y su persistencia por medio de la API local de `main.py`; `PhoneAgenda` controla el formulario, los filtros, el listado agrupado y los reportes. Si ya existían contactos guardados en `localStorage`, se copian al archivo del servidor la primera vez que se inicia.

Los mensajes rápidos abren WhatsApp Web o la aplicación con el número y el texto elegidos; la persona usuaria confirma el envío desde WhatsApp. Los teléfonos deben incluir el código de país para que WhatsApp pueda localizarlos. Los contactos de ejemplo usan números y correos ficticios.

La lista de emergencia incluye el ECU 911, Policía Nacional, Bomberos Quito, Hospital Eugenio Espejo, Hospital Pediátrico Baca Ortiz y Cruz Roja, con acceso de emergencia mediante el 911. El contacto institucional de Bomberos Quito se tomó de su [página oficial de contacto](https://www.bomberosquito.gob.ec/contacto/); las instituciones articuladas al ECU 911 se describen en su [sitio oficial](https://www.ecu911.gob.ec/instituciones-articuladas/). Para emergencias reales, llama al 911.

## Repositorios y archivos

- `index.html`: estructura de la interfaz y estilos utilitarios de Tailwind.
- `app.js`: clases `ContactRepository` y `PhoneAgenda`, operaciones CRUD, sincronización, filtros y resumen.
- `main.py`: servidor local y API para leer y guardar la matriz.
- `.agenda-data/contacts.json`: almacenamiento persistente local, excluido del control de versiones.

Los datos quedan en este equipo y no se sincronizan entre equipos o navegadores distintos. Mantén una copia de `.agenda-data/contacts.json` si necesitas respaldar o trasladar la agenda.
