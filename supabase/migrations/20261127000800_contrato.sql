-- =========================================================
-- LINDO HOGAR · Etapa 5: datos de la tienda y plantilla del contrato (N8)
-- Formato actual del contrato; la dueña puede cambiarlo en Más → Configuración.
-- =========================================================
update configuracion
set valor = valor || jsonb_build_object(
      'direccion', 'Av. Héroes del Chaco lado Acre Sport',
      'ciudad', 'Riberalta - Beni - Bolivia',
      'propietario', 'Hernan Ururi Mita',
      'telefonos', jsonb_build_array('67198257', '64457529'))
where clave = 'tienda';

insert into configuracion (clave, valor) values
  ('plantilla_contrato', to_jsonb(
     'Se entregó {{productos}} en la fecha {{fecha}} a {{cliente}} CI. {{ci}} CEL: {{celular}} con la suma de {{saldo}}. '
  || 'Pagará en {{numero_cuotas}} cuotas {{modalidad}}, cada cuota de {{cuota}}, la primera el {{primera_cuota}}, '
  || 'para los fines consiguientes y en conformidad firman al pie los siguientes.'::text)),
  ('clausula_contrato', to_jsonb('En caso de incumplimiento este documento servirá para los asuntos legales por Ley.'::text))
on conflict (clave) do nothing;
