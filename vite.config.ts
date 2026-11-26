import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig } from 'vite';
import type { Connect, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const PERSISTENCIA_PATH = fileURLToPath(new URL('./persistencia.json', import.meta.url));
const MAX_BODY_BYTES = 16 * 1024;

interface PersistenciaData {
  metaPromocion: number;
  metaVotacion: number;
  refrescoSegundos: number;
}

const PERSISTENCIA_DEFAULT: PersistenciaData = {
  metaPromocion: 60,
  metaVotacion: 30,
  refrescoSegundos: 12,
};

function normalizarNumero(valor: unknown, fallback: number, min: number, max: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function normalizarPersistencia(raw: unknown): PersistenciaData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    metaPromocion: normalizarNumero(obj.metaPromocion, PERSISTENCIA_DEFAULT.metaPromocion, 0, 100),
    metaVotacion: normalizarNumero(obj.metaVotacion, PERSISTENCIA_DEFAULT.metaVotacion, 0, 100),
    refrescoSegundos: Math.round(
      normalizarNumero(obj.refrescoSegundos, PERSISTENCIA_DEFAULT.refrescoSegundos, 1, 3600),
    ),
  };
}

async function leerPersistenciaArchivo(): Promise<PersistenciaData> {
  try {
    const contenido = await fs.readFile(PERSISTENCIA_PATH, 'utf-8');
    return normalizarPersistencia(JSON.parse(contenido));
  } catch {
    return { ...PERSISTENCIA_DEFAULT };
  }
}

async function escribirPersistenciaArchivo(data: PersistenciaData): Promise<PersistenciaData> {
  const normalizada = normalizarPersistencia(data);
  await fs.writeFile(PERSISTENCIA_PATH, `${JSON.stringify(normalizada, null, 2)}\n`, 'utf-8');
  return normalizada;
}

function leerBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('El cuerpo de la solicitud es demasiado grande.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function enviarJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function registrarMiddlewarePersistencia(middlewares: Connect.Server): void {
  middlewares.use((req, res, next) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname !== '/api/persistencia' && pathname !== '/persistencia.json') {
      next();
      return;
    }

    const method = (req.method ?? 'GET').toUpperCase();

    if (method === 'GET') {
      void leerPersistenciaArchivo()
        .then((data) => enviarJson(res, 200, data))
        .catch(() => enviarJson(res, 500, { error: 'No se pudo leer persistencia.json.' }));
      return;
    }

    if ((method === 'PUT' || method === 'POST') && pathname === '/api/persistencia') {
      void leerBody(req)
        .then((bodyText) => {
          const parsed: unknown = JSON.parse(bodyText);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            enviarJson(res, 400, { error: 'Formato JSON inválido.' });
            return;
          }
          return escribirPersistenciaArchivo(parsed as PersistenciaData).then((guardada) => {
            enviarJson(res, 200, guardada);
          });
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'No se pudo guardar persistencia.json.';
          enviarJson(res, 400, { error: message });
        });
      return;
    }

    enviarJson(res, 405, { error: 'Método no permitido.' });
  });
}

function persistenciaPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'persistencia-json-plugin',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configureServer(server) {
      registrarMiddlewarePersistencia(server.middlewares);
    },
    configurePreviewServer(server) {
      registrarMiddlewarePersistencia(server.middlewares);
    },
    async writeBundle() {
      const data = await leerPersistenciaArchivo();
      const target = path.resolve(outDir, 'persistencia.json');
      await fs.writeFile(target, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), persistenciaPlugin()],
});
