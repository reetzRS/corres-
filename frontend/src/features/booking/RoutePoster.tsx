/** Presentation only: no wallet, contract or lifecycle logic belongs in this component. */
export function RoutePoster() {
  return <div className="route-poster">
    <div className="route-poster__top"><span>CONEXÃO CAPIXABA</span><span>PESSOA / PESSOA</span></div>
    <div><h2>Todo mundo<br />tem um <em>corre.</em></h2><p>Você escolhe o caminho.<br />Vocês combinam a corrida.</p></div>
    <svg className="route-poster__track" viewBox="0 0 330 360" role="img" aria-label="Linha de transporte estilizada em rosa">
      <path d="M270 -20v130c0 30-22 50-52 50h-40c-30 0-50 20-50 50v30c0 30-20 50-50 50H-10" />
      <circle cx="270" cy="62" r="14" /><circle cx="202" cy="160" r="14" /><circle cx="128" cy="231" r="14" />
      <text x="214" y="30">PARTIDA</text><text x="162" y="264">SEU DESTINO</text>
    </svg>
    <div className="route-poster__bottom"><span><span className="flag" aria-hidden="true" />Inspirado no Espírito Santo</span><strong>100% da tarifa ao motorista</strong></div>
  </div>;
}
