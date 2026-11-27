/** Símbolo LH: techo redondeado dorado, L de Lidia, H de Hernán con cojín terracota. */
export function Simbolo({ claro = false, className = 'h-8 w-auto' }: { claro?: boolean; className?: string }) {
  const letras = claro ? '#FBF4E8' : '#17463A'
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden="true">
      <path d="M10 46 L60 8 L110 46" fill="none" stroke="#E0A83E" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 52 V88 H48" fill="none" stroke={letras} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M64 56 V88 M96 56 V88 M64 78 H96" fill="none" stroke={letras} strokeWidth="13" strokeLinecap="round" />
      <rect x="71" y="57" width="18" height="15" rx="4" fill="#B9532C" />
    </svg>
  )
}

/** Logo horizontal. Sobre verde: "Lindo" dorado y "Hogar" crema. Sobre claro: terracota y verde. */
export function Logo({ sobreVerde = false }: { sobreVerde?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Simbolo claro={sobreVerde} className="h-9 w-auto" />
      <span className="text-xl font-black leading-none tracking-tight">
        <span className={sobreVerde ? 'text-[#F2C76E]' : 'text-terracota'}>Lindo</span>{' '}
        <span className={sobreVerde ? 'text-crema' : 'text-verde'}>Hogar</span>
      </span>
    </div>
  )
}
