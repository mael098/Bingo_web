import { useMemo, useRef, useState } from 'react';
import { Button, Descriptions, Drawer, Empty, Input, Space, Typography } from 'antd';
import { padresDelArbol } from './capturasTabla';
import type { CapturaFila } from './capturasTabla';
import './CapturasArbol.css';

const normalizar = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

export default function CapturasArbol({ data }: { data: CapturaFila[] }) {
  const padres = useMemo(() => padresDelArbol(data), [data]);
  const [busqueda, setBusqueda] = useState('');
  const [cerrados, setCerrados] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [seleccionado, setSeleccionado] = useState<CapturaFila>();
  const viewport = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const visibles = useMemo(() => {
    const filtro = normalizar(busqueda.trim());
    return padres.filter(padre => normalizar(padre.nombre).includes(filtro));
  }, [padres, busqueda]);
  const layout = useMemo(() => {
    let y = 32;
    const grupos = [];
    for (const padre of visibles) {
      const hijos = cerrados.has(padre.key) ? [] : padre.children ?? [];
      const alto = Math.max(88, hijos.length * 100);
      const grupo = { padre, hijos, y, centro: y + alto / 2, alto };
      y += alto + 40;
      grupos.push(grupo);
    }
    return { grupos, alto: Math.max(400, y) };
  }, [visibles, cerrados]);

  const alternar = (key: string) => setCerrados(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const cambiarZoom = (factor: number) => setZoom(prev => Math.max(0.3, Math.min(2, Math.round(prev * factor * 100) / 100)));

  return (
    <div className="capturas-arbol">
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search aria-label="Buscar padres por nombre" placeholder="Buscar padre por nombre" allowClear value={busqueda}
          onChange={event => setBusqueda(event.target.value)} style={{ width: 300, maxWidth: '100%' }} />
        <Button onClick={() => cambiarZoom(1 / 1.2)} aria-label="Alejar diagrama">−</Button>
        <Typography.Text>{Math.round(zoom * 100)}%</Typography.Text>
        <Button onClick={() => cambiarZoom(1.2)} aria-label="Acercar diagrama">+</Button>
        <Button onClick={() => { setZoom(1); viewport.current?.scrollTo({ top: 0, left: 0 }); }}>Restablecer vista</Button>
        <Button onClick={() => setCerrados(new Set())}>Expandir todos</Button>
        <Button onClick={() => setCerrados(new Set(padres.map(padre => padre.key)))}>Contraer todos</Button>
      </Space>
      <Typography.Paragraph type="secondary">
        {visibles.length} de {padres.length} grupos de padres. Arrastra el fondo para moverte; pulsa un hijo para ver su información.
        {' '}Los registros sin padre están reunidos en «Sin padre».
      </Typography.Paragraph>
      {!visibles.length ? <Empty description="No hay coincidencias para mostrar." /> : (
        <div ref={viewport} className="capturas-arbol-viewport" tabIndex={0} aria-label="Diagrama de padres e hijos, desplazable"
          onPointerDown={event => {
            if (event.button !== 0 || (event.target as Element).closest('button')) return;
            const el = event.currentTarget;
            arrastre.current = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop };
            el.setPointerCapture(event.pointerId);
          }}
          onPointerMove={event => {
            if (!arrastre.current) return;
            event.currentTarget.scrollLeft = arrastre.current.left - event.clientX + arrastre.current.x;
            event.currentTarget.scrollTop = arrastre.current.top - event.clientY + arrastre.current.y;
          }}
          onPointerUp={() => { arrastre.current = null; }}
          onPointerCancel={() => { arrastre.current = null; }}
        >
          <svg width={850 * zoom} height={layout.alto * zoom} viewBox={`0 0 850 ${layout.alto}`} role="group" aria-label="Árbol de capturas">
            {layout.grupos.map(({ padre, hijos, y, centro }) => (
              <g key={padre.key}>
                {hijos.map((hijo, i) => (
                  <path key={hijo.key} d={`M 322 ${centro} C 405 ${centro}, 405 ${y + i * 100 + 44}, 488 ${y + i * 100 + 44}`}
                    fill="none" stroke="#a74989" strokeWidth="2" />
                ))}
                <foreignObject x={22} y={centro - 40} width={300} height={80}>
                  <button className="capturas-arbol-nodo capturas-arbol-padre" aria-expanded={!cerrados.has(padre.key)} onClick={() => alternar(padre.key)}>
                    <strong>{cerrados.has(padre.key) ? '+' : '−'} {padre.nombre}</strong>
                    <span>{padre.cantidad} hijos{hijos.length > 0 && hijos.length !== padre.cantidad ? ` · ${hijos.length} coincidencias` : ''}</span>
                  </button>
                </foreignObject>
                {hijos.map((hijo, i) => (
                  <foreignObject key={hijo.key} x={488} y={y + i * 100 + 4} width={340} height={80}>
                    <button className="capturas-arbol-nodo" onClick={() => setSeleccionado(hijo)}>
                      <strong>{hijo.nombre}</strong>
                      <span>Seccional: {hijo.seccional} · ID: {hijo.id || 'Sin ID'}</span>
                    </button>
                  </foreignObject>
                ))}
              </g>
            ))}
          </svg>
        </div>
      )}
      <Drawer title={seleccionado?.nombre} open={!!seleccionado} onClose={() => setSeleccionado(undefined)}>
        {seleccionado && <Descriptions column={1} items={[
          { key: 'id', label: 'ID', children: seleccionado.id || 'Sin registrar' },
          { key: 'seccional', label: 'Seccional', children: seleccionado.seccional },
          { key: 'telefono', label: 'Teléfono', children: seleccionado.telefono || 'Sin registrar' },
          { key: 'municipio', label: 'Municipio', children: seleccionado.municipio || 'Sin registrar' },
        ]} />}
      </Drawer>
    </div>
  );
}
