import React from 'react';
import { Card, Typography } from 'antd';

const Ubicaciones: React.FC = () => {
  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Ubicaciones
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Mapa general de ubicaciones activas.
      </Typography.Paragraph>
      <Card style={{ marginTop: 16 }}>
        <div style={{ position: 'relative', paddingTop: '56.25%' }}>
          <iframe
            title="Mapa de ubicaciones"
            src="https://www.google.com/maps?q=Mexico%20City&output=embed"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 0,
            }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </Card>
    </section>
  );
};

export default Ubicaciones;
