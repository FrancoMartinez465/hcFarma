interface FondoMarcaProps {
  className?: string;
}

/** Cruces y cuadrados del cartel de HC Farma, como decoración sobre fondos azules. */
export function FondoMarca({ className = '' }: FondoMarcaProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 360"
      preserveAspectRatio="xMaxYMid slice"
      className={`pointer-events-none absolute ${className}`}
    >
      <g fill="#ffffff" fillOpacity=".09">
        <rect x="150" y="96" width="62" height="62" />
        <rect x="192" y="138" width="48" height="48" />
        <rect x="204" y="230" width="36" height="78" />
        <rect x="112" y="196" width="34" height="34" />
      </g>
      <g fill="#ffffff" fillOpacity=".16">
        <path d="M84 40h16v16h16v16h-16v16H84V72H68V56h16z" />
        <path d="M196 26h12v12h12v12h-12v12h-12V50h-12V38h12z" />
        <path d="M168 262h14v14h14v14h-14v14h-14v-14h-14v-14h14z" />
        <path d="M58 300h10v10h10v10H68v10H58v-10H48v-10h10z" />
      </g>
      <g fill="none" stroke="#A3D14B" strokeWidth="2.5" strokeOpacity=".8">
        <circle cx="178" cy="80" r="4" />
        <circle cx="224" cy="212" r="4" />
      </g>
    </svg>
  );
}
