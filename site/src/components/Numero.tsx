import { useNumeroAnimado } from '../lib/hooks.ts';

interface Props {
  valor: number;
  formato: (v: number) => string;
  className?: string;
}

/** Cifra que anima el cambio entre valores; los lectores de pantalla reciben solo el valor final. */
export function Numero({ valor, formato, className }: Props) {
  const v = useNumeroAnimado(valor);
  return (
    <span className={className}>
      <span aria-hidden="true">{formato(v)}</span>
      <span className="visualmente-oculto">{formato(valor)}</span>
    </span>
  );
}
