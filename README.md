# TaskFlow

TaskFlow es un planificador de tareas con estética Windows 98 que reúne en una sola interfaz varias herramientas de productividad.

## Qué incluye

- **Tareas**: crear, editar (nombre, contenido, fecha y estado), marcar como hechas/reabrir, eliminar y persistir en `localStorage`.
- **Papelera de reciclaje**: restaurar o eliminar tareas de forma segura.
- **Calendario**: eventos con FullCalendar y gestión local.
- **Clima**: temperatura y ubicación actual (Open-Meteo).
- **Reloj**: hora local en tiempo real.
- **Temporizador y alarmas**: utilidades rápidas desde la interfaz.
- **Frase del día**: mensaje motivacional local.
- **Notificaciones y sonido**: avisos opcionales dentro de la app.

## Demo

- Proyecto publicado: https://maurux01.github.io/TaskFlow/

## Ejecutar localmente

1. Clona o descarga este repositorio.
2. Abre la carpeta del proyecto.
3. Abre `index.html` en tu navegador, o usa un servidor local:
   - VS Code: extensión **Live Server**.
   - Python: `python -m http.server 8000` y luego visita `http://localhost:8000`.
4. Para ver la pantalla de cuenta, abre `HTML/Account.html`.

No requiere instalación de dependencias: las librerías se cargan por CDN.

## Estructura del proyecto

```text
TaskFlow/
├── index.html
├── README.md
├── Assets/
│   ├── logo.png
│   ├── Taskflow.png
│   └── wireframe.png
├── CSS/
│   └── style.css
├── HTML/
│   └── Account.html
├── JS/
│   ├── index.js        # UI, validación, eventos, modales, APIs y lógica de interacción
│   └── taskManager.js  # TaskManager: CRUD, render, persistencia y papelera
└── Sprint/
    ├── sprint#1/
    ├── sprint#2/
    └── sprint#3/
```

## Uso rápido

1. Pulsa **Nueva tarea**.
2. Completa nombre, contenido, estado y fecha.
3. Usa **Agregar** para guardar o **Cancelar** para cerrar sin guardar.
4. En cada tarea puedes **Editar**, cambiar estado, usar **Marcar como completada/Reabrir** o **Eliminar**.
5. Al editar, ajusta los campos y pulsa **Guardar cambios** (o **Cancelar** para salir sin guardar).
6. Las tareas se guardan automáticamente en el navegador (LocalStorage).

## Convenciones de UI

- **Verde**: acciones de aceptar/confirmar positivas (Agregar, Guardar, Aceptar, Sí).
- **Rojo**: acciones de cancelar/cerrar o destructivas (Cancelar, No, Ahora no, Eliminar/Vaciar cuando aplica).
- Botones con estados hover/active y soporte de `prefers-reduced-motion`.

## Tecnologías y APIs

- HTML, CSS y JavaScript (vanilla)
- Bootstrap 5 (CDN)
- FullCalendar (CDN)
- Open-Meteo (clima)
- LocalStorage (persistencia)

## Estado del proyecto

El proyecto conserva la evolución por sprints (S1-S3): wireframe/UI, validación, gestión de tareas, actualización de estado, eliminación y persistencia. Las guías de entrega están en `Sprint/` en formato PDF.

## Recursos

- Trello: https://trello.com/b/NyN3cwda/personal-project-generation
- Figma: https://www.figma.com/design/gwwLYaZRAwn027K6FYgYbU/Taskflow-planificador-de-tareas?node-id=0-1&t=M2keFS30TokYQRMB-1

## Créditos

Hecho por Mauro Infante (Maurux01) con apoyo del bootcamp Generation Colombia.

Copyright (c) 2026. All Rights Reserved.
