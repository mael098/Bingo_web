import { useRef, useState } from "react";
import { Alert, Button, Card, Col, Form, Input, Row } from "antd";
import { getSession, isUserId } from "./session";
import type { Session } from "./session";
import { API_BASE_URL } from "./api";

interface DatosUsuario {
  username: string;
  email: string;
  password: string;
  nombre: string;
  paterno: string;
  materno: string;
}

type Id = Session["userId"];

function claveAlta(userId: Id) {
  return `manejoUsuarios:ultimaAlta:${userId}`;
}

interface AltaPendiente {
  usuarioId: Id;
  personaId?: Id;
}

async function detalleError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  const message = body?.error?.message;
  return typeof message === "string" && message.trim() ? ` ${message}` : "";
}

function obtenerAltaPendiente(): AltaPendiente | undefined {
  const session = getSession();
  if (!session) return undefined;

  try {
    const alta = JSON.parse(localStorage.getItem(claveAlta(session.userId)) ?? "null");
    if (isUserId(alta?.usuarioId)) {
      if (alta.personaId === undefined) return { usuarioId: alta.usuarioId };
      if (alta.capturistaPendiente === true && isUserId(alta.personaId)) {
        return { usuarioId: alta.usuarioId, personaId: alta.personaId };
      }
    }
  } catch {
    return undefined;
  }
}

export default function ManejoUsuarios() {
  const [form] = Form.useForm<DatosUsuario>();
  const [guardando, setGuardando] = useState(false);
  const envioEnCurso = useRef(false);
  const [altaPendiente, setAltaPendiente] = useState(obtenerAltaPendiente);
  const [aviso, setAviso] = useState<{ tipo: "success" | "error"; texto: string }>();

  const guardarUsuario = async (values: DatosUsuario) => {
    if (envioEnCurso.current) return;

    const session = getSession();
    if (!session) {
      setAviso({ tipo: "error", texto: "Tu sesión expiró. Vuelve a iniciar sesión." });
      return;
    }

    setAviso(undefined);
    envioEnCurso.current = true;
    setGuardando(true);
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.jwt}`,
    };
    const clave = claveAlta(session.userId);
    let usuarioId = altaPendiente?.usuarioId;
    let personaId = altaPendiente?.personaId;
    try {
      if (usuarioId === undefined) {
        const response = await fetch(`${API_BASE_URL}/api/users`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            username: values.username.trim(),
            email: values.email.trim(),
            password: values.password,
            role: 1,
            confirmed: true,
            blocked: false,
          }),
        });

        if (!response.ok) {
          throw new Error(response.status === 401 || response.status === 403
            ? "La sesión actual no tiene autorización para crear usuarios."
            : `No se pudo guardar el usuario (código ${response.status}).${await detalleError(response)}`);
        }

        const resultado = await response.json().catch(() => null);
        const id = resultado?.documentId ?? resultado?.id ?? resultado?.data?.documentId ?? resultado?.data?.id;
        if (!isUserId(id)) throw new Error("El servidor confirmó el usuario, pero no devolvió su ID.");

        usuarioId = id;
        setAltaPendiente({ usuarioId: id });
        form.resetFields(["username", "email", "password"]);
      }

      if (personaId === undefined) {
        localStorage.setItem(clave, JSON.stringify({ usuarioId }));
        const { nombre, paterno, materno } = values;
        const response = await fetch(`${API_BASE_URL}/api/personas`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            data: { nombre: nombre.trim(), paterno: paterno.trim(), materno: materno.trim() },
          }),
        });
        if (!response.ok) {
          throw new Error(`El usuario se guardó. No se pudo guardar la persona (código ${response.status}).${await detalleError(response)}`);
        }

        const resultado = await response.json().catch(() => null);
        const id = resultado?.data?.documentId ?? resultado?.documentId ?? resultado?.data?.id ?? resultado?.id;
        if (!isUserId(id)) throw new Error("El servidor confirmó la persona, pero no devolvió su ID.");

        personaId = id;
        setAltaPendiente({ usuarioId, personaId });
      }

      localStorage.setItem(clave, JSON.stringify({ usuarioId, personaId, capturistaPendiente: true }));
      const response = await fetch(`${API_BASE_URL}/api/capturistas`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          data: {
            usuario: { connect: [{ documentId: String(usuarioId) }] },
            persona: { connect: [{ documentId: String(personaId) }] },
          },
        }),
      });
      if (!response.ok) {
        throw new Error(`No se pudo guardar el capturista (código ${response.status}).${await detalleError(response)}`);
      }

      localStorage.setItem(clave, JSON.stringify({ usuarioId, personaId }));
      setAltaPendiente(undefined);
      form.resetFields();
      setAviso({ tipo: "success", texto: "Capturista guardado correctamente." });
    } catch (error) {
      const etapa = personaId !== undefined ? "capturista" : usuarioId !== undefined ? "persona" : "usuario";
      const texto = error instanceof Error && !(error instanceof TypeError)
        ? error.message
        : `No se pudo confirmar el guardado de ${etapa}.`;
      setAviso({ tipo: "error", texto });
    } finally {
      envioEnCurso.current = false;
      setGuardando(false);
    }
  };

  const descartarAltaPendiente = () => {
    const session = getSession();
    if (session) localStorage.removeItem(claveAlta(session.userId));
    setAltaPendiente(undefined);
    setAviso(undefined);
    form.resetFields();
  };

  return (
    <Card title="Manejo de usuarios">
      {aviso && (
        <Alert type={aviso.tipo} title={aviso.texto} showIcon style={{ marginBottom: 16 }} />
      )}
      {altaPendiente && !guardando && (
        <>
          <Alert
            type="info"
            title={altaPendiente.personaId === undefined
              ? `Usuario guardado (ID ${altaPendiente.usuarioId}). Completa los datos de la persona.`
              : "Usuario y persona guardados. Puedes reintentar el alta del capturista."}
            style={{ marginBottom: 16 }}
          />
          <Button onClick={descartarAltaPendiente} style={{ marginBottom: 16 }}>
            Empezar otra alta
          </Button>
        </>
      )}
      <Form form={form} layout="vertical" onFinish={guardarUsuario} disabled={guardando}>
        <Row gutter={24}>
          {!altaPendiente && (
            <Col xs={24} md={12}>
              <Form.Item
                name="username"
                label="Usuario:"
                rules={[{ required: true, whitespace: true, message: "Ingresa el usuario." }]}
              >
                <Input autoComplete="off" />
              </Form.Item>
              <Form.Item
                name="email"
                label="email:"
                rules={[
                  { required: true, whitespace: true, message: "Ingresa el correo electrónico." },
                  { type: "email", transform: (value: string) => value?.trim(), message: "Ingresa un correo válido." },
                ]}
              >
                <Input type="email" autoComplete="off" />
              </Form.Item>
              <Form.Item
                name="password"
                label="Password"
                rules={[{ required: true, whitespace: true, message: "Ingresa la contraseña." }]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
          )}
          {altaPendiente?.personaId === undefined && (
            <Col xs={24} md={12}>
              <Form.Item name="nombre" label="Nombre:" rules={[{ required: true, whitespace: true, message: "Ingresa el nombre." }]}>
                <Input />
              </Form.Item>
              <Form.Item name="paterno" label="Paterno:" rules={[{ required: true, whitespace: true, message: "Ingresa el apellido paterno." }]}>
                <Input />
              </Form.Item>
              <Form.Item name="materno" label="Materno:" rules={[{ required: true, whitespace: true, message: "Ingresa el apellido materno." }]}>
                <Input />
              </Form.Item>
            </Col>
          )}
        </Row>
        <Button type="primary" htmlType="submit" loading={guardando}>
          {altaPendiente?.personaId === undefined ? "Guardar capturista" : "Reintentar alta del capturista"}
        </Button>
      </Form>
    </Card>
  );
}
