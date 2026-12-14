// Horizontal bar chart of the best-selling products (GET /api/admin/stats/top-products).
//   <TopProductsChart products={[{ productId: 17, name: "Whole Milk 1 L", unitsSold: 142 }, …]} />
// The drawing is hidden from screen readers; they get the summary sentence and
// a numbered list instead.

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { plural, summarizeTopProducts } from "./chartFormat.js";
import "./charts.css";

const ROW_HEIGHT = 48;
const AXIS_ROOM = 40;
const NAME_WIDTH = 140;
const BAR_COLOR = "var(--color-primary)";
const GRID_COLOR = "var(--color-border)";

function ProductTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const product = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">{product.name}</p>
      <p>{plural(product.unitsSold, "unit")} sold</p>
    </div>
  );
}

export default function TopProductsChart({ products }) {
  return (
    <figure className="chart">
      <figcaption className="chart__summary">{summarizeTopProducts(products)}</figcaption>
      <div className="chart__drawing" aria-hidden="true">
        <ResponsiveContainer width="100%" height={products.length * ROW_HEIGHT + AXIS_ROOM}>
          <BarChart data={products} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
            <XAxis type="number" allowDecimals={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={NAME_WIDTH} tickLine={false} axisLine={false} />
            <Tooltip content={<ProductTooltip />} cursor={{ fill: "var(--color-surface-muted)" }} />
            <Bar dataKey="unitsSold" fill={BAR_COLOR} radius={[0, 4, 4, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ol className="visually-hidden" aria-label="Best-selling products">
        {products.map((product) => (
          <li key={product.productId}>
            {product.name}: {plural(product.unitsSold, "unit")} sold
          </li>
        ))}
      </ol>
    </figure>
  );
}
