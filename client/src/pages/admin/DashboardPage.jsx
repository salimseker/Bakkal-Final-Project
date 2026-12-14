// Admin dashboard (/admin): today's numbers as four cards that link to the
// matching lists, the revenue and best-seller charts, and the five newest orders.

import { useState } from "react";
import DashboardCharts from "./dashboard/DashboardCharts.jsx";
import SummaryCards from "./dashboard/SummaryCards.jsx";
import LatestOrders from "./dashboard/LatestOrders.jsx";
import "./DashboardPage.css";

const todayFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

export default function DashboardPage() {
  // The date of the visit; the numbers below are reloaded on every visit anyway.
  const [today] = useState(() => todayFormatter.format(new Date()));
  return (
    <div className="dashboard stack">
      <div>
        <h1>Dashboard</h1>
        <p className="dashboard__date">{today}</p>
      </div>
      <SummaryCards />
      <DashboardCharts />
      <LatestOrders />
    </div>
  );
}
