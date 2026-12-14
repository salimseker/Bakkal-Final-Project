// The two dashboard charts, each in its own card with loading, empty and
// error states: revenue per day and the best-selling products (last 7 days,
// cancelled orders not counted).

import { getRevenue, getTopProducts } from "../../../api/admin/stats.js";
import RevenueChart from "../../../components/admin/RevenueChart.jsx";
import { hasRevenue } from "../../../components/admin/chartFormat.js";
import TopProductsChart from "../../../components/admin/TopProductsChart.jsx";
import { Card, ErrorMessage, Skeleton } from "../../../components/ui/index.js";
import { useApi } from "../../../hooks/useApi.js";

export const CHART_DAYS = 7;
export const TOP_PRODUCTS_LIMIT = 5;
const SKELETON_HEIGHT = 260;

function ChartPanel({ id, title, errorTitle, state, isEmpty, emptyMessage, children }) {
  function renderBody() {
    if (state.error) {
      return <ErrorMessage title={errorTitle} message={state.error.message} onRetry={state.reload} />;
    }
    if (!state.data) return <Skeleton shape="rect" height={SKELETON_HEIGHT} />;
    if (isEmpty(state.data)) return <p className="dashboard__chart-empty">{emptyMessage}</p>;
    return children(state.data);
  }

  return (
    <Card as="section" aria-labelledby={id} aria-busy={!state.data && !state.error} className="dashboard__chart">
      <h2 id={id} className="dashboard__chart-title">
        {title}
      </h2>
      {renderBody()}
    </Card>
  );
}

export default function DashboardCharts() {
  const revenue = useApi((signal) => getRevenue({ days: CHART_DAYS }, { signal }), []);
  const topProducts = useApi(
    (signal) => getTopProducts({ days: CHART_DAYS, limit: TOP_PRODUCTS_LIMIT }, { signal }),
    [],
  );

  return (
    <div className="dashboard__charts">
      <ChartPanel
        id="revenue-chart-title"
        title={`Revenue, last ${CHART_DAYS} days`}
        errorTitle="Could not load the revenue chart"
        state={revenue}
        isEmpty={(days) => !hasRevenue(days)}
        emptyMessage={`No sales in the last ${CHART_DAYS} days yet.`}
      >
        {(days) => <RevenueChart days={days} />}
      </ChartPanel>
      <ChartPanel
        id="top-products-title"
        title={`Top ${TOP_PRODUCTS_LIMIT} products, last ${CHART_DAYS} days`}
        errorTitle="Could not load the best sellers"
        state={topProducts}
        isEmpty={(products) => products.length === 0}
        emptyMessage={`No products sold in the last ${CHART_DAYS} days yet.`}
      >
        {(products) => <TopProductsChart products={products} />}
      </ChartPanel>
    </div>
  );
}
