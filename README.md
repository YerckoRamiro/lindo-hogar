# Lindo Hogar — Sistema de ventas, créditos e inventario

App web instalable (PWA) para la Comercial Mueblería Lindo Hogar (Riberalta, Beni).
Funciona en computadora y celular con el mismo código.

| Carpeta | Contenido |
| --- | --- |
| `app/` | Aplicación React + TypeScript + Vite + Tailwind |
| `supabase/migrations/` | Base de datos (se aplican en orden) |
| `supabase/seed_prueba.sql` | 12 productos de prueba (inventados) |
| `docs/` | Análisis, diseño y marca |
| `CLAUDE.md` | Contexto para programar con IA |

## Ejecutar en tu computadora

Requisitos: Node.js 20 o superior.

```bash
cd app
copy .env.example .env      # en Windows (en Mac/Linux: cp .env.example .env)
npm install
npm run dev
```

Abre la dirección que aparece (por ejemplo http://localhost:5173).
Para probar en el celular, conéctalo al mismo WiFi y abre la dirección "Network" que muestra la consola.

## Primer uso

1. Pulsa **Crear cuenta**. La **primera cuenta** que se crea es la de la **dueña** (rol propietario, activa).
2. Supabase envía un correo de confirmación: abre el enlace y luego ingresa.
3. Los empleados crean su cuenta igual; quedan **pendientes** hasta que la dueña los active en **Usuarios**.

## Publicar y respaldar

Pasos completos en [`docs/operacion/Publicar_y_Respaldar.md`](docs/operacion/Publicar_y_Respaldar.md).

### Resumen: Cloudflare Pages

Proyecto conectado a este repositorio · Directorio raíz `app` · Comando `npm run build` · Salida `dist`.
Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (valores en `app/.env.example`).
