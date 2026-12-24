import { useEffect } from "react";
import { PRODUCT_NAME } from "./genioConfig";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === PRODUCT_NAME ? title : `${title} · ${PRODUCT_NAME}`;
  }, [title]);
}
