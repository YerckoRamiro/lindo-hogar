-- 0900 · Buscar clientes sin importar tildes ni mayúsculas (revisión 27/11/2026)
-- "jose" encuentra a "José", "nunez" a "Núñez". La columna se calcula sola.
alter table clientes add column if not exists busqueda text
  generated always as (
    translate(lower(coalesce(nombre, '') || ' ' || coalesce(ci, '') || ' ' || coalesce(celular, '')),
              'áéíóúüñàèìòù', 'aeiouunaeiou')
  ) stored;
