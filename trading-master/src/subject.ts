import { useSearchParams } from "react-router-dom";
import { useStore } from "./store";

export function useSubject() {
  const { state } = useStore();
  const [params] = useSearchParams();
  const sample = params.get("sample");
  const student = state.students.find((item) => item.id === (sample || state.youId)) ?? null;
  return { student, sample, preview: Boolean(sample && student) };
}

export function withSample(path: string, sample: string | null): string {
  if (!sample) return path;
  return `${path}?sample=${encodeURIComponent(sample)}`;
}
