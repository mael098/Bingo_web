import React, { useEffect, useState } from 'react';
import { Card, Typography, Spin, Alert } from 'antd';
import { GoogleMap, useJsApiLoader, MarkerF } from '@react-google-maps/api';
import logoIcon from './assets/logo 360 sin fondo 3D.png';

type Ubicacion = {
  latitud: number;
  longitud: number;
};

type ApiItem = {
  latitud: string;
  longitud: string;
};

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
          icon={
            window.google?.maps
              ? {
                  url: logoIcon,
                  scaledSize: new window.google.maps.Size(40, 40),
                  anchor: new window.google.maps.Point(20, 20),
                }
              : undefined
          }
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
    const fetchAllAfiliads = async () => {
      const token = import.meta.env.VITE_API_TOKEN;
      if (!token) {
        throw new Error('Token no configurado. Verifica el archivo .env y reinicia el servidor.');
      }

      const baseUrl = 'https://mcdnorte.mx/api/afiliads';
      const pageSize = 100;
      let page = 1;
      let all: ApiItem[] = [];
      let pageCount = 1;

      do {
        const url = `${baseUrl}?pagination[page]=${page}&pagination[pageSize]=${pageSize}`;
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Error ${response.status} en página ${page}: Verifica que el token sea correcto`);
        }

        const result = await response.json();
        if (result.error) {
          throw new Error(result.error.message || 'Error al cargar datos');
        }

        all = all.concat(result.data || []);
        pageCount = result.meta?.pagination?.pageCount ?? page;
        page += 1;
      } while (page <= pageCount);

      return all;
    };

    const fetchLocations = async () => {
      try {
        const allData = await fetchAllAfiliads();
        
        const ubicaciones: Ubicacion[] = allData
          .map((item: ApiItem) => ({ latitud: parseFloat(item.latitud), longitud: parseFloat(item.longitud) }))
          .filter((u: Ubicacion) => u && !isNaN(u.latitud) && !isNaN(u.longitud));
        
        setLocations(ubicaciones);

      } catch (error) {
        console.error('Error al cargar ubicaciones:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchLocations();
  }, []);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Ubicaciones
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Mapa general de ubicaciones activas.
      </Typography.Paragraph>
      {error && <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />}
      <Spin spinning={loading} tip="Cargando datos de ubicación...">
        <Card style={{ marginTop: 16 }}>
          <MapContainer ubicaciones={locations} />
        </Card>
      </Spin>
    </section>
  );
};

export default Ubicaciones;
