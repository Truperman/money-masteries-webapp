import type { StageId } from "./journey";
import { useLang, useT } from "./lang";

export function useStageNames(): Record<StageId, string> {
  const t = useT();
  return {
    setup: t("Your setup", "Tu configuración", "Sua configuração"),
    bot: t("Your trading bot", "Tu bot de trading", "Seu robô de trading"),
    master: t("Master Control Center", "Centro de Control Maestro", "Central de Controle Mestre"),
  };
}

const ORDER: StageId[] = ["setup", "bot", "master"];

/** Three labels above the guided conversation. The step count below them stays. */
export function StageBar({ current }: { current: StageId }) {
  const names = useStageNames();
  const t = useT();
  const lang = useLang();
  const at = ORDER.indexOf(current);
  return (
    <div lang={lang}>
      <ol className="stage-bar" aria-label={t("Your initiation", "Tu iniciación", "Sua iniciação")}>
        {ORDER.map((id, index) => (
          <li key={id} className={index < at ? "done" : index === at ? "now" : undefined} aria-current={index === at ? "step" : undefined}>
            <b>{index + 1}</b>
            <span>{names[id]}</span>
          </li>
        ))}
      </ol>
      {lang === "en" ? null : (
        <p className="fine">
          {t("", "La configuración guiada está en inglés por ahora.", "A configuração guiada está em inglês por enquanto.")}
        </p>
      )}
    </div>
  );
}
