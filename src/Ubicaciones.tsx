import React, { useEffect, useState } from 'react';
import { Card, Typography, Spin, Alert } from 'antd';
import { GoogleMap, useJsApiLoader, MarkerF } from '@react-google-maps/api';
import { cargarPersonas } from './personas';
import { getSession } from './session';

type Ubicacion = {
  latitud: number;
  longitud: number;
  nombre: string;
  direccion: string;
  seccion: string;
};

function texto(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function coordenada(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return NaN;
}

const MapContainer: React.FC<{ ubicaciones: Ubicacion[] }> = ({ ubicaciones }) => {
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
    >
      {ubicaciones.map((loc, index) => (
        <MarkerF
          key={index}
          position={{ lat: loc.latitud, lng: loc.longitud }}
          title={`${loc.nombre}\n${loc.direccion}\nSección: ${loc.seccion}`}
        />
      ))}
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
        const personas = await cargarPersonas(jwt, controller.signal);
        if (controller.signal.aborted) return;

        const ubicaciones = personas.map((persona) => {
          const fields = persona.attributes && typeof persona.attributes === 'object'
            ? persona.attributes as Record<string, unknown> : persona;
          return {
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
