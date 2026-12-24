import type { Building } from "api";
import { useEffect, useState } from "react";
import { api } from "./api.ts";
import { CampusMap } from "./map/CampusMap.tsx";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; buildings: Building[] };

export function App() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    async function load() {
      try {
        const res = await api.api.buildings.$get();
        // API が 503 を返したときや、proxy がエラー応答を返したときも失敗にする
        if (!res.ok) throw new Error(`status ${res.status}`);
        const { buildings } = await res.json();
        setState({ status: "ok", buildings });
      } catch {
        setState({ status: "error" });
      }
    }
    load();
  }, []);

  if (state.status === "loading") return <p className="notice">読み込み中</p>;
  if (state.status === "error")
    return <p className="notice">建物のデータを読めませんでした</p>;
  return <CampusMap buildings={state.buildings} />;
}
