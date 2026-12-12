import { scaleLinear } from 'd3-scale';
import { fmtEntero, fmtMillones } from '../lib/format.ts';
import { useAncho, useMedia } from '../lib/hooks.ts';
import type { ExportacionesData, Medida } from '../lib/types.ts';
import { Segmentado } from './Segmentado.tsx';

interface Props {
  data: ExportacionesData;
  medida: Medida;
  anio: number;
  onCambio: (v: { medida?: Medida; anio?: number }) => void;
}

export function Exportaciones({ data, medida, anio, onCambio }: Props) {
  const angosto = useMedia('(max-width: 900px)');
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const serie = data.anual;
  const valor = (a: { volumen: number; fob: number }) => (medida === 'volumen' ? a.volumen : a.fob);
  const record = serie.reduce((m, a) => (valor(a) > valor(m) ? a : m), serie[0]!);
  const actual = serie.find((a) => a.anio === anio) ?? serie.at(-1)!;
  const destinos = data.destinos[String(actual.anio)] ?? [];
  const primero = [...destinos].sort((a, b) => b[2] - a[2])[0];

  const margen = { top: 40, right: 0, bottom: 32, left: angosto ? 0 : 60 };
  const W = Math.max(280, ancho), H = angosto ? 260 : 400;
  const iw = W - margen.left - margen.right, ih = H - margen.top - margen.bottom;
  const y = scaleLinear().domain([0, Math.max(...serie.map(valor)) * 1.05]).range([ih, 0]).nice(3);
  const bw = iw / serie.length;
  const etiquetaY = (v: number) => (medida === 'volumen' ? `${fmtMillones(v, 1)} mill.` : `USD ${fmtEntero(v / 1e6)} mill.`);
  const marcasX = serie.filter((a) => a.anio % (angosto ? 10 : 5) === 0).map((a) => a.anio);

  const ordenados = [...destinos].sort((a, b) => (medida === 'volumen' ? b[1] - a[1] : b[2] - a[2])).slice(0, 8);
  const maxDestino = Math.max(1, ...ordenados.map((d) => (medida === 'volumen' ? d[1] : d[2])));

  return (
    <section id="exportaciones" className="seccion seccion--neblina" aria-labelledby="exportaciones-titulo">
      <div className="contenedor">
        <h2 id="exportaciones-titulo" className="display seccion__titulo">
          Hacia dónde va
        </h2>
        <p className="seccion__bajada">
          En {actual.anio} Chile exportó {fmtMillones(actual.volumen)} millones de m³ de madera aserrada por USD {fmtEntero(actual.fob / 1e6)} millones.
          {primero && ` ${primero[0]} fue el principal comprador, con el ${fmtEntero((primero[2] / actual.fob) * 100)}% del valor.`}
        </p>

        <div className="exportaciones__cuerpo">
          <div>
            <div style={{ maxWidth: 260 }}>
              <Segmentado
                etiqueta="Medida"
                valor={medida}
                onCambio={(m) => onCambio({ medida: m })}
                opciones={[
                  { valor: 'volumen', nombre: 'Volumen' },
                  { valor: 'fob', nombre: 'Valor FOB' },
                ]}
              />
            </div>
            <p className="etiqueta" style={{ margin: '28px 0 0' }}>
              {medida === 'volumen' ? 'Millones de m³ exportados por año' : 'Millones de dólares FOB por año'}. Toca una barra para ver sus destinos.
            </p>
            <div className="grafico" ref={ref}>
              {ancho > 0 && (
                <svg width={W} height={H} className="barras" role="group" aria-label="Exportaciones por año">
                  <g transform={`translate(${margen.left},${margen.top})`}>
                    {y.ticks(3).map((t) =>
                      t === 0 ? null : (
                        <g key={t} transform={`translate(0,${y(t)})`}>
                          <line className="grafico__grilla" x2={iw} />
                          <text x={angosto ? 0 : -10} dy={angosto ? -6 : 4} textAnchor={angosto ? 'start' : 'end'}>
                            {etiquetaY(t)}
                          </text>
                        </g>
                      ),
                    )}
                    <line x2={iw} y1={ih} y2={ih} stroke="var(--tinta)" />
                    {serie.map((a, i) => {
                      const h = ih - y(valor(a));
                      const sel = a.anio === actual.anio;
                      const color = sel ? 'var(--tiza)' : a.anio === record.anio ? 'var(--duramen)' : 'var(--eucalipto)';
                      return (
                        <g
                          key={a.anio}
                          role="button"
                          tabIndex={0}
                          aria-pressed={sel}
                          aria-label={`${a.anio}: ${etiquetaY(valor(a))}`}
                          style={{ cursor: 'pointer', outline: 'none' }}
                          onClick={() => onCambio({ anio: a.anio })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onCambio({ anio: a.anio });
                            }
                          }}
                        >
                          <rect x={i * bw} y={0} width={bw} height={ih} fill="transparent" />
                          <rect x={i * bw + Math.min(2, bw * 0.15)} y={ih - h} width={Math.max(1, bw - Math.min(4, bw * 0.3))} height={h} rx={2} fill={color} />
                        </g>
                      );
                    })}
                    <text x={(serie.indexOf(record) + 0.5) * bw} y={y(valor(record)) - 26} textAnchor="middle" style={{ fill: 'var(--duramen)', fontWeight: 600, fontSize: 12 }}>
                      {record.anio}, récord
                    </text>
                    <text x={(serie.indexOf(record) + 0.5) * bw} y={y(valor(record)) - 10} textAnchor="middle" style={{ fill: 'var(--duramen)', fontWeight: 600, fontSize: 12 }}>
                      {etiquetaY(valor(record))}
                    </text>
                    {marcasX.map((m) => (
                      <text key={m} x={(m - serie[0]!.anio + 0.5) * bw} y={ih + 22} textAnchor="middle">
                        {m}
                      </text>
                    ))}
                  </g>
                </svg>
              )}
            </div>
          </div>

          <div>
            <h3 style={{ fontSize: 18, marginBottom: 20 }}>Principales destinos en {actual.anio}</h3>
            <table className="destinos">
              <thead>
                <tr>
                  <th scope="col">País</th>
                  <th scope="col">{medida === 'volumen' ? 'Volumen' : 'Valor FOB'}</th>
                  <th scope="col" className="num">
                    USD por m³
                  </th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map(([pais, vol, fob]) => {
                  const v = medida === 'volumen' ? vol : fob;
                  return (
                    <tr key={pais}>
                      <th scope="row">
                        {pais}
                      </th>
                      <td>
                        <span className="destinos__barra">
                          <i style={{ width: `${(v / maxDestino) * (angosto ? 88 : 180)}px` }} />
                          {medida === 'volumen' ? `${fmtEntero(vol / 1000)} mil m³` : `USD ${fmtMillones(fob, 1)} mill.`}
                        </span>
                      </td>
                      <td className="num">{vol ? fmtEntero(fob / vol) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <p className="nota" style={{ marginTop: 32 }}>
          Madera aserrada de todas las especies. Valor FOB en dólares, según los registros de exportación publicados por INFOR. Se excluyen las pocas filas con menos de USD 20 por m³, cuya unidad no parece ser m³ (0,4% del volumen).
        </p>
      </div>
    </section>
  );
}
