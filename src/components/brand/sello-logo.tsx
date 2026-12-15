interface SelloLogoProps {
  className?: string;
  size?: number;
}

export function SelloLogo({ className = '', size = 32 }: SelloLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo de Sello"
    >
      {/* Marco cuadrado con borde dentado de sello rotado 45 grados */}
      <g transform="rotate(45 60 60)">
        <path
          d="M 24 24 L 32.5 24 A 3.5 3.5 0 0 0 39.5 24 L 44.5 24 A 3.5 3.5 0 0 0 51.5 24 L 56.5 24 A 3.5 3.5 0 0 0 63.5 24 L 68.5 24 A 3.5 3.5 0 0 0 75.5 24 L 80.5 24 A 3.5 3.5 0 0 0 87.5 24 L 96 24 L 96 32.5 A 3.5 3.5 0 0 0 96 39.5 L 96 44.5 A 3.5 3.5 0 0 0 96 51.5 L 96 56.5 A 3.5 3.5 0 0 0 96 63.5 L 96 68.5 A 3.5 3.5 0 0 0 96 75.5 L 96 80.5 A 3.5 3.5 0 0 0 96 87.5 L 96 96 L 87.5 96 A 3.5 3.5 0 0 0 80.5 96 L 75.5 96 A 3.5 3.5 0 0 0 68.5 96 L 63.5 96 A 3.5 3.5 0 0 0 56.5 96 L 51.5 96 A 3.5 3.5 0 0 0 44.5 96 L 39.5 96 A 3.5 3.5 0 0 0 32.5 96 L 24 96 L 24 87.5 A 3.5 3.5 0 0 0 24 80.5 L 24 75.5 A 3.5 3.5 0 0 0 24 68.5 L 24 63.5 A 3.5 3.5 0 0 0 24 56.5 L 24 51.5 A 3.5 3.5 0 0 0 24 44.5 L 24 39.5 A 3.5 3.5 0 0 0 24 32.5 Z"
          fill="#ffffff"
          stroke="#2563eb"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect
          x="31"
          y="31"
          width="58"
          height="58"
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.2"
        />
      </g>

      {/* Parte superior de la S */}
      <path
        d="M 69 47 C 69 39.5, 51 39.5, 51 47.5 C 51 52, 53 54.5, 54.5 56"
        stroke="#2563eb"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />

      {/* Parte inferior de la S */}
      <path
        d="M 65.5 64 C 67 65.5, 69 68, 69 72.5 C 69 80.5, 51 80.5, 51 73"
        stroke="#2563eb"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />

      {/* Punto ovalado central (simulando una l pequeña) */}
      <rect
        x="57.25"
        y="53.5"
        width="5.5"
        height="13"
        rx="2.75"
        fill="#3b82f6"
      />
    </svg>
  );
}