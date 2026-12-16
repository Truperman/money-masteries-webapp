import { useEffect } from "react";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === "Trading Master" ? title : `${title} · Trading Master`;
  }, [title]);
}
