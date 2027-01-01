export default function AdminLoading() {
  return <main className="admin-main" aria-busy="true" aria-label="Carregando painel"><div className="admin-heading-skeleton" /><div className="admin-metric-grid">{Array.from({ length: 5 }, (_, index) => <div className="admin-card-skeleton" key={index} />)}</div></main>;
}
