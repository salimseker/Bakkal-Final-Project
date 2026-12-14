// Line chart of the revenue per day (GET /api/admin/stats/revenue).
//   <RevenueChart days={[{ date: "2026-12-14", revenue: 482050, orders: 37 }, …]} />
// The drawing is hidden from screen readers; they get the summary sentence and
// a table with every day instead.

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "../../utils/money.js";
import "./charts.css";
import { formatAxisMoney, formatLongDay, formatShortDay, plural, summarizeRevenue } from "./chartFormat.js";

const CHART_HEIGHT = 260;
const LINE_COLOR = "var(--color-primary)";
const GRID_COLOR = "var(--color-border)";

function RevenueTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const day = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">{formatLongDay(day.date)}</p>
      <p>{formatMoney(day.revenue)}</p>
      <p className="chart-tooltip__muted">{plural(day.orders, "order")}</p>
    </div>
  );
}

export default function RevenueChart({ days }) {
  return (
    <figure className="chart">
      <figcaption className="chart__summary">{summarizeRevenue(days)}</figcaption>
      <div className="chart__drawing" aria-hidden="true">
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={days} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatShortDay} tickLine={false} />
            <YAxis tickFormatter={formatAxisMoney} width={72} tickLine={false} axisLine={false} />
            <Tooltip content={<RevenueTooltip />} />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke={LINE_COLOR}
              strokeWidth={3}
              dot={{ r: 4, fill: LINE_COLOR }}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <table className="visually-hidden">
        <caption>Revenue per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Revenue</th>
            <th scope="col">Orders</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row">{formatLongDay(day.date)}</th>
              <td>{formatMoney(day.revenue)}</td>
              <td>{day.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
