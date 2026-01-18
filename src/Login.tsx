import { Button, Card, Form, Input, message } from "antd";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();

  const onFinish = async (values: { identifier?: string; password?: string }) => {
    try {
      const response = await fetch("https://notasdeinteres.icu/api/auth/local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: values.identifier ?? "",
          password: values.password ?? "",
        }),
      });
      const data = await response.json();

      if (data?.jwt) {
        const now = new Date();
        // Establecer la expiración para 3 horas a partir de ahora
        const item = {
          expiry: now.getTime() + 3 * 60 * 60 * 1000,
        };
        localStorage.setItem("session", JSON.stringify(item));
        navigate("/", { replace: true });
        return;
      }

      message.error("Usuario o contraseña inválidos.");
    } catch {
      message.error("No se pudo iniciar sesión.");
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <Card style={{ width: 320 }}>
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item name="identifier" label="Usuario" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            Login
          </Button>
        </Form>
      </Card>
    </div>
  );
}
