import { useEffect, useState } from "react";
import { api } from "./api.ts";

export function App() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await api.api.health.$get();
        // API が止まっていると proxy がエラー応答を返すので、res.ok も見る
        setMessage(res.ok ? "API: ok" : "API: つながりません");
      } catch {
        setMessage("API: つながりません");
      }
    }
    checkHealth();
  }, []);

  return <p>{message}</p>;
}
