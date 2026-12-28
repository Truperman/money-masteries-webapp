import { useEffect, useState, type ReactNode } from "react";
import { useT } from "./lang";

type PaneId = "chart" | "feed" | "journal" | "broker";

/* Drawn by hand for the mockup. These are shapes, not a market. */
const BARS: [number, number][] = [
  [118, 104], [104, 110], [110, 92], [92, 97], [97, 80], [80, 88], [88, 74], [74, 79], [79, 62], [62, 70],
  [70, 66], [66, 78], [78, 73], [73, 60], [60, 64], [64, 49], [49, 56], [56, 44], [44, 51], [51, 40],
];
const DELTA = [8, -5, 12, -4, 14, -7, 10, -3, 16, -8, 5, -12, 6, 13, -4, 15, -6, 11, -7, 12];

export function ControlCenter() {
  const t = useT();
  const [open, setOpen] = useState<PaneId | null>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  const panes: { id: PaneId; title: string; body: ReactNode }[] = [
    {
      id: "chart",
      title: t("Chart", "Gráfico", "Gráfico"),
      body: (
        <svg viewBox="0 0 460 210" role="img" aria-label={t("Simulated chart with volume levels", "Gráfico simulado con niveles de volumen", "Gráfico simulado com níveis de volume")}>
          {([["VAH", 58], ["POC", 78], ["VAL", 108]] as const).map(([name, y]) => (
            <g key={name}>
              <line x1="0" x2="418" y1={y} y2={y} className={name === "POC" ? "lv poc" : "lv"} />
              <text x="424" y={y + 4}>{name}</text>
            </g>
          ))}
          {BARS.map(([from, to], index) => {
            const x = 12 + index * 20;
            const up = to <= from;
            const delta = DELTA[index] ?? 0;
            return (
              <g key={x} className={up ? "cu" : "cd"}>
                <line x1={x + 5} x2={x + 5} y1={Math.min(from, to) - 7} y2={Math.max(from, to) + 6} />
                <rect x={x} width="10" y={Math.min(from, to)} height={Math.max(3, Math.abs(to - from))} />
                <rect x={x} width="10" y={delta > 0 ? 180 - delta : 180} height={Math.abs(delta)} className={delta > 0 ? "du" : "dd"} />
              </g>
            );
          })}
          <text x="424" y="184">Δ</text>
        </svg>
      ),
    },
    {
      id: "feed",
      title: t("Live Bot Feed & P&L", "Actividad del bot y resultados", "Atividade do robô e resultados"),
      body: (
        <>
          <ul className="mc-feed">
            <li><i className="wait" />{t("Waiting for a pullback to the low-volume area", "Esperando un retroceso a la zona de bajo volumen", "Esperando um recuo até a área de baixo volume")}</li>
            <li><i className="ok" />{t("Delta and trend agree", "El delta y la tendencia coinciden", "O delta e a tendência concordam")}</li>
            <li><i className="no" />{t("Skipped: news in 15 minutes", "Omitido: noticia en 15 minutos", "Ignorado: notícia em 15 minutos")}</li>
            <li>
              <i className={flat ? "no" : "ok"} />
              {flat
                ? t("Flattened. No open paper position.", "Todo cerrado. No hay posición de práctica abierta.", "Tudo fechado. Nenhuma posição simulada aberta.")
                : t("Paper position open, stop in place", "Posición de práctica abierta, con límite de pérdida", "Posição simulada aberta, com limite de perda")}
            </li>
          </ul>
          <p className="fine">
            {t("P&L appears here once a paper account is connected.", "Los resultados aparecen aquí cuando conectas una cuenta de práctica.", "Os resultados aparecem aqui quando você conecta uma conta simulada.")}
          </p>
          <button type="button" className="mc-kill" aria-pressed={flat} onClick={() => setFlat((value) => !value)}>
            {flat ? t("Reset the demo", "Reiniciar la demo", "Reiniciar a demo") : t("Kill switch: flatten paper", "Apagado: cerrar todo en práctica", "Desligar: fechar tudo no simulado")}
          </button>
        </>
      ),
    },
    {
      id: "journal",
      title: t("Trading Journal", "Diario de comercio bursátil", "Diário de comércio no mercado"),
      body: (
        <dl className="mc-journal">
          <div>
            <dt>{t("Why I took it", "Por qué entré", "Por que entrei")}</dt>
            <dd>{t("Pullback held above value, buyers stepped in", "El retroceso aguantó sobre el valor y entraron compradores", "O recuo segurou acima do valor e compradores entraram")}</dd>
          </div>
          <div>
            <dt>{t("What I saw", "Qué vi", "O que vi")}</dt>
            <dd>{t("Screenshot and order flow saved with the trade", "Captura y flujo de órdenes guardados con la operación", "Captura e fluxo de ordens salvos com a operação")}</dd>
          </div>
          <div>
            <dt>{t("What to change", "Qué cambiar", "O que mudar")}</dt>
            <dd>{t("Wait for the second confirmation", "Esperar la segunda confirmación", "Esperar a segunda confirmação")}</dd>
          </div>
        </dl>
      ),
    },
    {
      id: "broker",
      title: t("Broker", "Bróker", "Corretora"),
      body: (
        <ol className="mc-steps">
          <li>{t("Pick your broker", "Elige tu bróker", "Escolha sua corretora")}</li>
          <li>{t("Paste a key that cannot withdraw", "Pega una clave que no puede retirar dinero", "Cole uma chave que não pode sacar")}</li>
          <li>{t("Test the connection", "Prueba la conexión", "Teste a conexão")}</li>
          <li>{t("Start on Paper and set your size", "Empieza en modo práctica y define tu tamaño", "Comece no simulado e defina o tamanho")}</li>
        </ol>
      ),
    },
  ];

  return (
    <div className={open ? "mc mc-one" : "mc"}>
      <p className="mc-label">
        <span className="session-dot" aria-hidden="true" />
        {t("Preview — simulated data", "Vista previa — datos simulados", "Prévia — dados simulados")}
      </p>
      <div className="mc-grid">
        {panes
          .filter((pane) => !open || pane.id === open)
          .map((pane) => (
            <section className={`mc-pane pane-${pane.id}`} key={pane.id} aria-label={pane.title}>
              <header>
                <h3>{pane.title}</h3>
                <button type="button" aria-expanded={open === pane.id} onClick={() => setOpen(open ? null : pane.id)}>
                  {open ? t("Show all four", "Ver los cuatro", "Ver os quatro") : t("Expand", "Ampliar", "Ampliar")}
                </button>
              </header>
              {pane.body}
            </section>
          ))}
      </div>
    </div>
  );
}
