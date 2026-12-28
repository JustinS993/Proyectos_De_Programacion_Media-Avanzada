# App de Notas con Markdown y Supabase

Aplicación de notas con autenticación, soporte para Markdown, carpetas y búsqueda, construida con React, TypeScript y Supabase.

## Características

- 🔐 **Autenticación**: Inicia sesión o registrate con email y contraseña
- 📝 **CRUD de Notas**: Crea, lee, actualiza y borra notas
- 📂 **Carpetas**: Organiza tus notas en carpetas
- 📖 **Markdown**: Soporte completo para Markdown con GFM
- 🔍 **Búsqueda**: Busca en el servidor por título o contenido con debounce
- 💾 **Autoguardado**: Guarda borradores automáticamente y muestra el estado de sincronización
- 🛟 **Edición segura**: Actualizaciones optimistas con reversión y errores visibles
- 📂 **Carpetas seguras**: Eliminar una carpeta conserva sus notas y las deja sin carpeta
- ☁️ **Supabase**: Persistencia en tiempo real

## Configuración

1. **Crea un proyecto en Supabase**: https://supabase.com
2. **Aplica el esquema y las políticas RLS** desde la raíz del proyecto:
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
   La migración repetible está en `supabase/migrations/`.

3. **Configura tus variables de entorno**:
   Copia `.env.example` a `.env` y agrega tus credenciales de Supabase:
   ```
   VITE_SUPABASE_URL=tu-supabase-url
   VITE_SUPABASE_ANON_KEY=tu-supabase-anon-key
   ```

4. **Instala las dependencias**:
   ```bash
   npm install
   ```

5. **Inicia el proyecto**:
   ```bash
   npm run dev
   ```

## Validación

- `npm run build`: compila TypeScript y genera la aplicación de producción.
- `npm test`: ejecuta pruebas unitarias para registro, inicio y cierre de sesión.
- `npm run test:db`: ejecuta pruebas pgTAP de CRUD y aislamiento RLS (requiere Supabase local iniciado con `npx supabase start`).
- `npm run lint`: valida los archivos TypeScript con la configuración flat de ESLint.
- `npx supabase db push`: aplica las migraciones del directorio `supabase/migrations` al proyecto vinculado.

## Tecnologías

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Supabase
- React Markdown
- Remark GFM
