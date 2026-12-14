// The row of four stat cards at the top of the dashboard, with its loading
// and error states.

import { getStatsSummary } from "../../../api/admin/stats.js";
import StatCard from "../../../components/admin/StatCard.jsx";
import { ErrorMessage, Skeleton } from "../../../components/ui/index.js";
import { useApi } from "../../../hooks/useApi.js";
import { buildSummaryCards } from "./summaryCards.js";

const CARD_COUNT = 4;
const CARD_HEIGHT = 112;

export default function SummaryCards() {
  const { data: summary, error, reload } = useApi((signal) => getStatsSummary({ signal }), []);

  if (error) {
    return <ErrorMessage title="Could not load today's numbers" message={error.message} onRetry={reload} />;
  }

  if (!summary) {
    return (
      <div className="dashboard__cards" aria-busy="true" aria-label="Loading today's numbers">
        {Array.from({ length: CARD_COUNT }, (_, index) => (
          <Skeleton key={index} shape="rect" height={CARD_HEIGHT} />
        ))}
      </div>
    );
  }

  return (
    <ul className="dashboard__cards" aria-label="Today at a glance">
      {buildSummaryCards(summary).map(({ key, ...card }) => (
        <li key={key}>
          <StatCard {...card} />
        </li>
      ))}
    </ul>
  );
}
