import { Button, Card, Form, Input, message } from "antd";
import { useNavigate } from "react-router-dom";
import { isUserId, saveSession } from "./session";
import { API_BASE_URL } from "./api";

export default function Login() {
  const navigate = useNavigate();
  const [messageApi, contextHolder] = message.useMessage();

  const onFinish = async (values: { identifier?: string; password?: string }) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/local`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: values.identifier ?? "",
          password: values.password ?? "",
        }),
      });
      const data = await response.json();

      if (response.ok && typeof data?.jwt === "string" && data.jwt.trim() && isUserId(data?.user?.id)) {
        saveSession(data.jwt, data.user.id);
        navigate("/", { replace: true });
        return;
      }

      messageApi.error("Usuario o contraseña inválidos.");
    } catch {
      messageApi.error("No se pudo iniciar sesión.");
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      {contextHolder}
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
