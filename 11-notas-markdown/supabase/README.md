# Supabase: migraciones y pruebas

La estructura y las políticas de `folders` y `notes` viven en `migrations/`. Aplica la migración a un proyecto vinculado con:

```sh
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Para verificar el aislamiento RLS y las operaciones de lectura, inserción, actualización y borrado con PostgreSQL local y pgTAP:

```sh
npx supabase start
npm run test:db
```

La prueba crea dos usuarios de fixture dentro de una transacción y termina con `rollback`; no conserva esos datos. Las pruebas unitarias de `signUp`, `signIn` y `signOut` se ejecutan con `npm test` y no requieren credenciales de Supabase.
