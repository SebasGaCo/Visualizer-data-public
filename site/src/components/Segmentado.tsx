interface Opcion<T extends string> {
  valor: T;
  nombre: string;
  detalle?: string;
}

interface Props<T extends string> {
  etiqueta: string;
  opciones: Opcion<T>[];
  valor: T;
  onCambio: (v: T) => void;
}

export function Segmentado<T extends string>({ etiqueta, opciones, valor, onCambio }: Props<T>) {
  const i = Math.max(0, opciones.findIndex((o) => o.valor === valor));
  return (
    <div className="segmentado" role="group" aria-label={etiqueta}>
      <span
        className="segmentado__indicador"
        aria-hidden="true"
        style={{ width: `calc((100% - 8px) / ${opciones.length})`, transform: `translateX(${i * 100}%)` }}
      />
      {opciones.map((o) => (
        <button key={o.valor} type="button" className="segmentado__opcion" aria-pressed={o.valor === valor} onClick={() => onCambio(o.valor)}>
          <span className="segmentado__nombre">{o.nombre}</span>
          {o.detalle && <span className="segmentado__detalle">{o.detalle}</span>}
        </button>
      ))}
    </div>
  );
}
