export default function Proximamente({ titulo, detalle, etapa }: { titulo: string; detalle: string; etapa: number }) {
  return (
    <div>
      <h1 className="titulo">{titulo}</h1>
      <div className="tarjeta mt-6 text-center">
        <p className="font-bold text-verde">{detalle}</p>
        <p className="mt-1 text-sm text-cafe/70">Se construye en la etapa {etapa}.</p>
      </div>
    </div>
  )
}
