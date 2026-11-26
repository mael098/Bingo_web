import React, { useEffect, useState } from 'react';
import { Card, Typography, Spin, Alert } from 'antd';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';
import { cargarColeccion } from './personas';
import { getSession } from './session';

type Ubicacion = {
  id: string;
  latitud: number;
  longitud: number;
  nombre: string;
  direccion: string;
  seccion: string;
  curp: string;
  telefono: string;
  redesSociales: string;
  claveElectoral: string;
};

const CLAVES_META = new Set(['id', 'documentid', '__component', 'createdat', 'updatedat', 'publishedat']);

const REDES_INDIVIDUALES: { clave: string; etiqueta: string }[] = [
  { clave: 'facebook', etiqueta: 'Facebook' },
  { clave: 'instagram', etiqueta: 'Instagram' },
  { clave: 'tiktok', etiqueta: 'TikTok' },
  { clave: 'twitter', etiqueta: 'Twitter' },
  { clave: 'x', etiqueta: 'X' },
  { clave: 'whatsapp', etiqueta: 'WhatsApp' },
  { clave: 'youtube', etiqueta: 'YouTube' },
  { clave: 'linkedin', etiqueta: 'LinkedIn' },
  { clave: 'telegram', etiqueta: 'Telegram' },
];

function texto(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function coordenada(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return NaN;
}

function normalizarClave(clave: string): string {
  return clave
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buscarCampo(fields: Record<string, unknown>, clavesNormalizadas: string[]): unknown {
  const mapa = new Map<string, unknown>();
  for (const [clave, valor] of Object.entries(fields)) {
    const norm = normalizarClave(clave);
    if (!mapa.has(norm)) mapa.set(norm, valor);
  }
  for (const clave of clavesNormalizadas) {
    const valor = mapa.get(clave);
    if (valor !== undefined && valor !== null && valor !== '') return valor;
  }
  return undefined;
}

function formatearValorRedes(valor: unknown): string {
  const directo = texto(valor);
  if (directo) return directo;

  if (Array.isArray(valor)) {
    return valor.map(formatearValorRedes).filter(Boolean).join(', ');
  }

  if (valor && typeof valor === 'object') {
    const obj = valor as Record<string, unknown>;
    const contenido = obj.data !== undefined ? obj.data : obj.attributes !== undefined ? obj.attributes : obj;
    if (contenido !== obj) return formatearValorRedes(contenido);

    return Object.entries(obj)
      .filter(([clave]) => !CLAVES_META.has(normalizarClave(clave)))
      .map(([clave, item]) => {
        const val = formatearValorRedes(item);
        return val ? `${clave}: ${val}` : '';
      })
      .filter(Boolean)
      .join(', ');
  }

  return '';
}

function extraerRedesSociales(fields: Record<string, unknown>): string {
  const campoDirecto = buscarCampo(fields, [
    'redessociales',
    'redsocial',
    'redes',
    'socialmedia',
    'social',
  ]);
  const textoDirecto = formatearValorRedes(campoDirecto);

  const individuales = REDES_INDIVIDUALES.map(({ clave, etiqueta }) => {
    const val = texto(buscarCampo(fields, [clave]));
    return val ? `${etiqueta}: ${val}` : '';
  }).filter(Boolean);

  const partes = [textoDirecto, ...individuales].filter(Boolean);
  return partes.length > 0 ? partes.join(' | ') : 'No registradas';
}

function textoMarcador(loc: Ubicacion): string {
  return [
    loc.nombre,
    loc.direccion,
    `Sección: ${loc.seccion}`,
    `CURP: ${loc.curp}`,
    `Teléfono: ${loc.telefono}`,
    `Redes sociales: ${loc.redesSociales}`,
    `Clave electoral: ${loc.claveElectoral}`,
  ].join('\n');
}

const MapContainer: React.FC<{ ubicaciones: Ubicacion[] }> = ({ ubicaciones }) => {
  const [seleccionada, setSeleccionada] = useState<Ubicacion | null>(null);
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const mapCenter = ubicaciones.length > 0
    ? { lat: ubicaciones[0].latitud, lng: ubicaciones[0].longitud }
    : { lat: 19.432608, lng: -99.133209 }; // Mexico City as default

  const mapContainerStyle = {
    height: '600px',
    width: '100%'
  };

  if (loadError) {
    return <Alert message="Error" description="No se pudo cargar el mapa. Verifica la clave de API." type="error" showIcon />;
  }

  return isLoaded ? (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      center={mapCenter}
      zoom={10}
      onClick={() => setSeleccionada(null)}
    >
      {ubicaciones.map((loc) => (
        <MarkerF
          key={loc.id}
          position={{ lat: loc.latitud, lng: loc.longitud }}
          title={textoMarcador(loc)}
          onClick={() => setSeleccionada(loc)}
        />
      ))}
      {seleccionada && (
        <InfoWindowF
          position={{ lat: seleccionada.latitud, lng: seleccionada.longitud }}
          onCloseClick={() => setSeleccionada(null)}
        >
          <div style={{ color: '#1f1f1f', maxWidth: 280, fontSize: 13, lineHeight: 1.5 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{seleccionada.nombre}</div>
            <div>{seleccionada.direccion}</div>
            <div><strong>Sección:</strong> {seleccionada.seccion}</div>
            <div><strong>CURP:</strong> {seleccionada.curp}</div>
            <div><strong>Teléfono:</strong> {seleccionada.telefono}</div>
            <div><strong>Redes sociales:</strong> {seleccionada.redesSociales}</div>
            <div><strong>Clave electoral:</strong> {seleccionada.claveElectoral}</div>
          </div>
        </InfoWindowF>
      )}
    </GoogleMap>
  ) : <Spin tip="Cargando mapa..." />;
};


const Ubicaciones: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [locations, setLocations] = useState<Ubicacion[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchLocations = async () => {
      try {
        const jwt = getSession()?.jwt;
        if (!jwt) throw new Error('Inicia sesión nuevamente para cargar las personas.');
        const personas = await cargarColeccion('personas', jwt, controller.signal, '*');
        if (controller.signal.aborted) return;

        const ubicaciones = personas.map((persona, index) => {
          const fields = persona.attributes && typeof persona.attributes === 'object'
            ? persona.attributes as Record<string, unknown> : persona;
          return {
            id: texto(persona.documentId ?? fields.documentId ?? persona.id) || `ubicacion-${index}`,
            latitud: coordenada(fields.latitud),
            longitud: coordenada(fields.longitud),
            nombre: [fields.nombre, fields.paterno, fields.materno]
              .map(texto).filter(Boolean).join(' ') || 'Nombre no registrado',
            seccion: texto(fields.seccion) || texto(fields['sección']) ||
              texto(fields.seccional) || 'No registrada',
            direccion: texto(fields.direccion) || texto(fields['dirección']) ||
              [
                [fields.calle, fields.numero].map(texto).filter(Boolean).join(' '),
                texto(fields.colonia),
                texto(fields.municipio),
              ].filter(Boolean).join(', ') || 'Dirección no registrada',
            curp: texto(buscarCampo(fields, ['curp'])) || 'No registrada',
            telefono: texto(buscarCampo(fields, ['telefono', 'celular', 'tel'])) || 'No registrado',
            redesSociales: extraerRedesSociales(fields),
            claveElectoral: texto(
              buscarCampo(fields, [
                'cveelectoral',
                'cveelector',
                'claveelector',
                'claveelectoral',
                'clavedeelector',
                'claveine',
                'clave',
              ]),
            ) || 'No registrada',
          };
        }).filter(({ latitud, longitud }) =>
          Number.isFinite(latitud) && Math.abs(latitud) <= 90 &&
          Number.isFinite(longitud) && Math.abs(longitud) <= 180
        );

        setLocations(ubicaciones);

      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Error al cargar ubicaciones:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void fetchLocations();
    return () => controller.abort();
  }, []);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Ubicaciones
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Mapa de las personas con coordenadas registradas.
      </Typography.Paragraph>
      {error && <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />}
      <Spin spinning={loading} tip="Cargando datos de ubicación...">
        <Card style={{ marginTop: 16 }}>
          {!loading && !error && locations.length === 0 && (
            <Alert type="info" showIcon message="No hay personas con coordenadas válidas para mostrar." style={{ marginBottom: 16 }} />
          )}
          <MapContainer ubicaciones={locations} />
        </Card>
      </Spin>
    </section>
  );
};

export default Ubicaciones;
