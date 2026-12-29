import { Fragment } from "react";
import { Link } from "react-router-dom";
import { useT } from "../lang";
import { useTitle } from "../useTitle";

export function Terms() {
  const t = useT();
  useTitle(t("Risk and terms", "Riesgo y términos", "Risco e termos"));
  const sections: [string, string][] = [
    [
      t("Not financial advice", "No es asesoría financiera", "Não é consultoria financeira"),
      t(
        "Trading Mastery is a student desk from Money Masteries. It is education and software around a setup process. It is not financial advice, investment advice, trading advice, a solicitation, or an offer to buy or sell any instrument. David is not, on the strength of this preview, your advisor, your broker, or the manager of your account.",
        "Trading Mastery es una mesa para estudiantes de Money Masteries. Es educación y software alrededor de un proceso de configuración. No es asesoría financiera, de inversión ni de comercio bursátil, ni una solicitud u oferta para comprar o vender ningún instrumento. Por esta vista previa, David no es tu asesor, tu bróker ni el administrador de tu cuenta.",
        "Trading Mastery é uma mesa para alunos da Money Masteries. É educação e software em torno de um processo de configuração. Não é consultoria financeira, de investimento ou de comércio no mercado, nem uma solicitação ou oferta para comprar ou vender qualquer instrumento. Por causa desta prévia, David não é o seu consultor, a sua corretora nem o gestor da sua conta.",
      ),
    ],
    [
      t("You can lose the money", "Puedes perder el dinero", "Você pode perder o dinheiro"),
      t(
        "Crypto, futures, and leveraged products can go to zero, and futures can lose more than a cash deposit depending on the contract and the broker. Past results, sample curves, and fictional student P&L in this preview are not results. They are layout. Nobody should fund an account because a sample chart points up.",
        "La cripto, los futuros y los productos apalancados pueden llegar a cero, y en futuros puedes perder más que tu depósito según el contrato y el bróker. Los resultados pasados, las curvas de muestra y las ganancias y pérdidas ficticias de estudiantes en esta vista previa no son resultados. Son diseño. Nadie debería fondear una cuenta porque un gráfico de muestra sube.",
        "Cripto, futuros e produtos alavancados podem ir a zero, e em futuros você pode perder mais do que o depósito, dependendo do contrato e da corretora. Resultados passados, curvas de amostra e lucros e prejuízos fictícios de alunos nesta prévia não são resultados. São layout. Ninguém deve depositar em uma conta porque um gráfico de amostra sobe.",
      ),
    ],
    [
      t("The $10,000,000 goal", "La meta de $10,000,000", "A meta de $10,000,000"),
      t(
        "Our goal is to help you reach $10,000,000 with copy trading and bots. That figure is a goal, not a promise. Trading involves risk of loss; past or sample results don't guarantee future results. It is not money already in your account, and it is not profit that has been earned.",
        "Nuestra meta es ayudarte a llegar a $10,000,000 con copia de operaciones y bots. Esa cifra es una meta, no una promesa. El comercio bursátil implica riesgo de pérdida; los resultados pasados o de muestra no garantizan resultados futuros. No es dinero que ya esté en tu cuenta ni una ganancia obtenida.",
        "Nossa meta é ajudar você a chegar a $10,000,000 com cópia de operações e robôs. Esse valor é uma meta, não uma promessa. O comércio no mercado envolve risco de perda; resultados passados ou de amostra não garantem resultados futuros. Não é dinheiro que já está na sua conta nem lucro já obtido.",
      ),
    ],
    [
      t("What you pay", "Lo que pagas", "O que você paga"),
      t(
        "All-Access is $17/month + usage. The monthly membership gives you full access to all three masteries (Real Estate Mastery, Ecommerce Mastery and Trading Mastery) and every AI tool, and you can cancel anytime. Usage is billed monthly at actual use, with a $30 monthly usage minimum. Usage is charged to your saved card each month at each membership renewal: your actual usage, or $30 if your usage was lower, shown as a \"Usage minimum adjustment\" line. Final usage is charged when the membership ends. If a usage payment fails, paid AI agents pause until it is paid. Copy trading has its own program payment, separate from the $17/month All-Access membership. Each month the copy-trading program payment is the higher of $17 and 30% of that month's profit from the copy trading. A month with no profit, or a loss, still bills the $17 floor unless our cap is already reached. Our total share is capped at $1,000,000. After that you keep 100%. Prepay is allowed and counts toward the cap. AI usage is billed separately based on what you use. It does not count toward the cap. This preview does not charge any of these amounts.",
        "All-Access cuesta $17 al mes + uso. La membresía mensual te da acceso completo a las tres maestrías (Real Estate Mastery, Ecommerce Mastery y Trading Mastery) y a todas las herramientas de IA, y puedes cancelar cuando quieras. El uso se cobra cada mes según el uso real, con un mínimo de uso de $30 al mes. El uso se cobra a tu tarjeta guardada cada mes, en cada renovación de la membresía: tu uso real, o $30 si tu uso fue menor, con una línea de \"Ajuste por mínimo de uso\". El uso final se cobra cuando termina la membresía. Si un pago de uso falla, los agentes de IA de pago se pausan hasta que se pague. La copia de operaciones tiene su propio pago del programa, aparte de la membresía All-Access de $17 al mes. Cada mes, el pago del programa de copia de operaciones es lo mayor entre $17 y el 30% de la ganancia de la copia de operaciones de ese mes. Un mes sin ganancia, o con pérdida, igual cobra el mínimo de $17, salvo que ya se haya alcanzado nuestro tope. Nuestra parte total tiene un tope de $1,000,000. Después te quedas con el 100%. Puedes pagar por adelantado y cuenta para el tope. El uso de IA se cobra aparte según lo que uses. No cuenta para el tope. Esta vista previa no cobra ninguno de estos montos.",
        "O All-Access custa $17/mês + uso. A assinatura mensal dá acesso completo aos três masteries (Real Estate Mastery, Ecommerce Mastery e Trading Mastery) e a todas as ferramentas de IA, e você pode cancelar quando quiser. O uso é cobrado mensalmente pelo uso real, com um mínimo de uso de $30 por mês. O uso é cobrado no seu cartão salvo todo mês, a cada renovação da assinatura: o seu uso real, ou $30 se o seu uso foi menor, com uma linha de \"Ajuste pelo mínimo de uso\". O uso final é cobrado quando a assinatura termina. Se um pagamento de uso falhar, os agentes de IA pagos ficam pausados até que seja pago. A cópia de operações tem o seu próprio pagamento do programa, separado da assinatura All-Access de $17/mês. Todo mês, o pagamento do programa de cópia de operações é o maior valor entre $17 e 30% do lucro da cópia de operações daquele mês. Um mês sem lucro, ou com prejuízo, ainda cobra o mínimo de $17, a menos que o nosso teto já tenha sido atingido. Nossa parte total tem teto de $1,000,000. Depois disso você fica com 100%. Você pode pagar adiantado, e isso conta para o teto. O uso de IA é cobrado à parte conforme o que você usar. Não conta para o teto. Esta prévia não cobra nenhum desses valores.",
      ),
    ],
    [
      t("Your account stays yours", "Tu cuenta sigue siendo tuya", "Sua conta continua sendo sua"),
      t(
        "The intended live product routes you to a venue you open yourself. You choose size. You can unfollow or unsubscribe. This preview does not send or store API keys, passwords, or card numbers. A later version may ask for a read-only key to compute P&L. It should never ask for a withdrawal permission.",
        "El producto real te lleva a una plataforma que abres tú. Tú eliges el tamaño. Puedes dejar de seguir o cancelar la suscripción. Esta vista previa no envía ni guarda claves de API, contraseñas ni números de tarjeta. Una versión posterior podría pedir una clave de solo lectura para calcular ganancias y pérdidas. Nunca debería pedir permiso de retiro.",
        "O produto real leva você a uma plataforma que você mesmo abre. Você escolhe o tamanho. Pode deixar de seguir ou cancelar a assinatura. Esta prévia não envia nem guarda chaves de API, senhas ou números de cartão. Uma versão futura pode pedir uma chave só de leitura para calcular lucros e prejuízos. Ela nunca deve pedir permissão de saque.",
      ),
    ],
    [
      t("Affiliate disclosure", "Aviso de afiliados", "Aviso de afiliados"),
      t(
        "Links to exchanges, brokers, software, and prop firms may be affiliate or invite links. Money Masteries may earn a commission if you open an account or buy a plan through them, at no extra charge to you. That is a material connection and it is shown next to the links, not only here. Partner buttons open only the official Money Masteries partner link for that venue. Until a link is switched on, the button says so and opens nothing; it never sends you to a generic signup page.",
        "Los enlaces a exchanges, brókers, software y firmas de fondeo pueden ser enlaces de afiliado o de invitación. Money Masteries puede ganar una comisión si abres una cuenta o compras un plan con ellos, sin costo extra para ti. Es una relación material y se muestra junto a los enlaces, no solo aquí. Los botones de socio abren solo el enlace oficial de socio de Money Masteries para esa plataforma. Mientras un enlace no esté activado, el botón lo indica y no abre nada; nunca te manda a una página de registro genérica.",
        "Os links para exchanges, corretoras, softwares e mesas proprietárias podem ser links de afiliado ou de convite. A Money Masteries pode ganhar uma comissão se você abrir uma conta ou comprar um plano por eles, sem custo extra para você. É uma relação material e aparece ao lado dos links, não só aqui. Os botões de parceiro abrem apenas o link oficial de parceiro da Money Masteries para aquela plataforma. Enquanto um link não estiver ativado, o botão avisa e não abre nada; ele nunca manda você para uma página de cadastro genérica.",
      ),
    ],
    [
      t("Prop firms are a different track", "Las firmas de fondeo son otra ruta", "As mesas proprietárias são outra trilha"),
      t(
        "Apex, Topstep, Tradeify, MyFundedFutures, and Take Profit Trader are offered only as referrals for independent trading. Their public rules restrict copying or mirroring another person. Do not attach a copy feed, a bot, a manual book, or a signal relay to an evaluation account. Read the firm's own rule before you pay them.",
        "Apex, Topstep, Tradeify, MyFundedFutures y Take Profit Trader se ofrecen solo como referencias para comercio bursátil independiente. Sus reglas públicas restringen copiar o replicar a otra persona. No conectes una señal de copia, un bot, un libro manual ni un reenvío de señales a una cuenta de evaluación. Lee la regla de la firma antes de pagarle.",
        "Apex, Topstep, Tradeify, MyFundedFutures e Take Profit Trader são oferecidas só como indicações para comércio no mercado independente. As regras públicas delas restringem copiar ou espelhar outra pessoa. Não conecte um sinal de cópia, um robô, um livro manual ou um repasse de sinais a uma conta de avaliação. Leia a regra da empresa antes de pagar.",
      ),
    ],
    [
      t("Countries and venues", "Países y plataformas", "Países e plataformas"),
      t(
        "Offshore copy venues do not serve every country. This preview will not hand a Bitget, Bybit, or BingX link to a student in the United States, Canada, France, Germany, or Japan. That list is not complete. Confirm the venue accepts you before you apply. US crypto stays on Kraken or Coinbase spot through a TradersPost-style subscription. Futures stay on a broker account you control.",
        "Las plataformas de copia extranjeras no atienden a todos los países. Esta vista previa no dará un enlace de Bitget, Bybit o BingX a un estudiante en Estados Unidos, Canadá, Francia, Alemania o Japón. Esa lista no está completa. Confirma que la plataforma te acepta antes de aplicar. La cripto en EE. UU. se queda en el mercado al contado de Kraken o Coinbase mediante una suscripción tipo TradersPost. Los futuros se quedan en una cuenta de bróker que tú controlas.",
        "As plataformas de cópia estrangeiras não atendem todos os países. Esta prévia não vai entregar um link da Bitget, Bybit ou BingX para um aluno nos Estados Unidos, Canadá, França, Alemanha ou Japão. Essa lista não é completa. Confirme que a plataforma aceita você antes de se cadastrar. Cripto nos EUA fica no mercado à vista da Kraken ou da Coinbase por meio de uma assinatura no estilo TradersPost. Futuros ficam em uma conta de corretora que você controla.",
      ),
    ],
    [
      t("Sample data", "Datos de muestra", "Dados de amostra"),
      t(
        "Names, emails, profits, and share figures for Maya Chen, Andre Silva, and the other desks are fictional. They exist so the interface can be reviewed. Emails end in sample.tradingmaster.test. Nothing is a real customer record.",
        "Los nombres, correos, ganancias y cifras de participación de Maya Chen, Andre Silva y las demás mesas son ficticios. Existen para poder revisar la interfaz. Los correos terminan en sample.tradingmaster.test. Nada es un registro real de clientes.",
        "Nomes, e-mails, lucros e valores de participação de Maya Chen, Andre Silva e das outras mesas são fictícios. Eles existem para que a interface possa ser revisada. Os e-mails terminam em sample.tradingmaster.test. Nada é um registro real de cliente.",
      ),
    ],
    [
      t("Voice", "Voz", "Voz"),
      t(
        "The orb in the intake is a visual element. It does not record audio.",
        "El orbe del cuestionario inicial es un elemento visual. No graba audio.",
        "O orbe do questionário inicial é um elemento visual. Ele não grava áudio.",
      ),
    ],
  ];
  return (
    <div className="wrap page prose">
      <header className="page-head">
        <p className="kicker">{t("Terms", "Términos", "Termos")}</p>
        <h1>{t("Risk, advice, and what this preview is.", "Riesgo, asesoría y qué es esta vista previa.", "Risco, consultoria e o que é esta prévia.")}</h1>
      </header>
      {sections.map(([heading, body]) => (
        <Fragment key={heading}>
          <h2>{heading}</h2>
          <p>{body}</p>
        </Fragment>
      ))}
      <p>
        <Link to="/">{t("Back to Trading Mastery", "Volver a Trading Mastery", "Voltar para o Trading Mastery")}</Link>
      </p>
    </div>
  );
}
