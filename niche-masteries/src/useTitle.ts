import { useEffect } from "react";
import { NICHE } from "./niche";

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${NICHE.productName}` : `${NICHE.productName} | Money Masteries`;
  }, [title]);
}
