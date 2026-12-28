/* Every Genio address lives here. To move the Control Center, change CONTROL_CENTER.
   To turn the Gen.io text into a link, set brandUrlLive to true. Do that only once Gen.io
   is ours: today it opens an unrelated company's website. */
const CONTROL_CENTER = "https://master-control-center.apps.grok.bot";

export const GENIO = {
  brandUrl: "https://Gen.io",
  brandUrlLive: false,
  funnelUrl: `${CONTROL_CENTER}/funnel`,
  dashboardUrl: `${CONTROL_CENTER}/dashboard`,
  controlCenterBase: CONTROL_CENTER,
} as const;

/** The official name. It is the same in English, Spanish and Portuguese. */
export const PRODUCT_NAME = "Trading Mastery v.1.0 (Genio)";

/** CFTC Rule 4.41 notice. The English text is the statement prescribed by 17 CFR 4.41(b)(1)(i),
    word for word: do not edit it. The regulatory label stays in English in every language. */
export const CFTC_LABEL = "CFTC RULE 4.41";
export const CFTC_NOTICE = {
  en: "These results are based on simulated or hypothetical performance results that have certain inherent limitations. Unlike the results shown in an actual performance record, these results do not represent actual trading. Also, because these trades have not actually been executed, these results may have under-or over-compensated for the impact, if any, of certain market factors, such as lack of liquidity. Simulated or hypothetical trading programs in general are also subject to the fact that they are designed with the benefit of hindsight. No representation is being made that any account will or is likely to achieve profits or losses similar to these being shown.",
  es: "Estos resultados se basan en resultados de rendimiento simulados o hipotéticos que tienen ciertas limitaciones inherentes. A diferencia de los resultados que se muestran en un historial de rendimiento real, estos resultados no representan operaciones reales. Además, como estas operaciones no se han ejecutado realmente, estos resultados pueden haber compensado de menos o de más el impacto, si lo hubiera, de ciertos factores del mercado, como la falta de liquidez. Los programas de comercio bursátil simulados o hipotéticos en general también están sujetos al hecho de que se diseñan con el beneficio de la retrospectiva. No se afirma que ninguna cuenta obtendrá, o sea probable que obtenga, ganancias o pérdidas similares a las que se muestran.",
  pt: "Estes resultados se baseiam em resultados de desempenho simulados ou hipotéticos que têm certas limitações inerentes. Ao contrário dos resultados mostrados em um histórico de desempenho real, estes resultados não representam operações reais. Além disso, como estas operações não foram realmente executadas, estes resultados podem ter compensado para menos ou para mais o impacto, se houver, de certos fatores de mercado, como a falta de liquidez. Programas de comércio no mercado simulados ou hipotéticos em geral também estão sujeitos ao fato de serem projetados com o benefício da retrospectiva. Não se afirma que qualquer conta terá, ou provavelmente terá, lucros ou perdas semelhantes aos que são mostrados.",
} as const;
