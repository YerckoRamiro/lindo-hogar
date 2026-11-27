# Publicar la app y respaldar la base — Lindo Hogar

## 1. Publicar en Cloudflare Pages (una sola vez)

1. Entra a https://dash.cloudflare.com → **Workers & Pages** → **Create** → pestaña **Pages** → **Connect to Git**.
2. Autoriza GitHub y elige el repositorio **YerckoRamiro/lindo-hogar**.
3. Configuración de compilación:
   | Campo | Valor |
   | --- | --- |
   | Project name | `lindo-hogar` (la dirección será `https://lindo-hogar.pages.dev`) |
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | `app` |
4. **Environment variables** (Production):
   | Variable | Valor |
   | --- | --- |
   | `NODE_VERSION` | `22` |
   | `VITE_SUPABASE_URL` | `https://ijomyfdwwkfeaavyimxp.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | el valor de `app/.env.example` |
5. **Save and Deploy**. Cada cambio que se sube a `main` se publica solo.

`app/public/_redirects` hace que las rutas de la app (por ejemplo `/cobrar/3`) funcionen al recargar la página.

## 2. Avisar a Supabase la dirección nueva (una sola vez)

Supabase → proyecto **lindo-hogar** → **Authentication** → **URL Configuration**:
- **Site URL:** `https://lindo-hogar.pages.dev`
- **Redirect URLs:** agregar `https://lindo-hogar.pages.dev/**` y `http://localhost:5173/**`

Sin esto, el enlace del correo de confirmación lleva a una página que no existe.

## 3. Instalar la app

- **Celular (Android/Chrome):** abrir `https://lindo-hogar.pages.dev` → menú ⋮ → **Agregar a pantalla principal**.
- **iPhone (Safari):** botón Compartir → **Agregar a inicio**.
- **Computadora (Chrome/Edge):** ícono de instalar en la barra de direcciones.

## 4. Respaldo diario

**Los datos no se borran nunca:** viven en Supabase y el sistema no elimina ventas, pagos ni movimientos (solo los anula). Los respaldos son copias de emergencia:

| Copia | Cuándo | Cuánto tiempo se guarda | Dónde |
| --- | --- | --- | --- |
| Diaria | Todos los días, 03:17 (hora de Bolivia) | 30 días | GitHub → Actions → Respaldo diario → Artifacts |
| Mensual | El día 1 de cada mes | **Para siempre** | GitHub → Releases → "Respaldo AAAA-MM" |

Todas van **cifradas** (AES-256), porque tienen datos de clientes. Recomendación extra: una vez al año, descargar la copia mensual de diciembre y guardarla también en un disco o en Google Drive.

**Activarlo (una sola vez):** GitHub → repositorio → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:
- `SUPABASE_DB_URL`: en Supabase → **Connect** → **Session pooler** → copiar la cadena y reemplazar `[YOUR-PASSWORD]` por la contraseña de la base (Supabase → Project Settings → Database → *Reset database password* si no la recuerdas).
- `BACKUP_PASSPHRASE`: una clave larga que inventes. **Anótala en papel**: sin ella no se puede abrir ningún respaldo.

Probarlo: **Actions** → **Respaldo diario** → **Run workflow** (marca "Guardar también como copia permanente" para probar la mensual). Al terminar, el archivo aparece en *Artifacts* y, si marcaste la casilla, en *Releases*.

**Qué incluye:** todas las tablas del sistema (`public`) y los usuarios (`auth`). **No incluye** las fotos de Storage (fotos de productos y de documentos de clientes); los documentos en papel siguen archivados en la tienda.

**Espacio:** el plan gratis de Supabase tiene 500 MB de base de datos. Una tienda de este tamaño usa pocos MB por año, así que alcanza para muchos años; en Supabase → Reports → Database se ve cuánto se usa. Si algún día se acerca al límite, se pasa al plan Pro sin perder nada.

### Restaurar un respaldo

```bash
gpg --decrypt lindo-hogar-AAAA-MM-DD.dump.gpg > respaldo.dump        # pide la BACKUP_PASSPHRASE
pg_restore --no-owner --no-privileges --clean --if-exists -d "CADENA_DE_CONEXION" respaldo.dump
```
Restaurar reemplaza los datos actuales: hacerlo solo en un proyecto nuevo o cuando se haya perdido información, y con ayuda técnica.
