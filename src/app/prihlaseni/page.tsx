"use client";
import { useState } from "react";
import { Alert, Button, Form, Input } from "antd";
import { Page, alertTitle } from "@/minimal";
import { api } from "@/ui/api";
import { safeBackPath } from "@/lib/safe-path";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onFinish(v: { password: string }) {
    setLoading(true);
    setError(null);
    try {
      await api("/api/prihlaseni", { method: "POST", body: JSON.stringify(v) });
      const back = new URLSearchParams(window.location.search).get("zpet");
      window.location.href = safeBackPath(back);
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="app-login">
      <Page title="Závěrky">
        {error && <Alert type="error" showIcon {...alertTitle(error)} />}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="password" label="Heslo" rules={[{ required: true, message: "Zadejte heslo aplikace." }]}>
            <Input.Password autoFocus style={{ width: 240 }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>Přihlásit se</Button>
        </Form>
      </Page>
    </div>
  );
}
