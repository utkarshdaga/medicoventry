import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  IndianRupee,
  PackageX,
  Percent,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { Alert, Button, Card, CardHeader, CategoryBadge, EmptyState, LoadingBlock, PageHeader, StatusPill, cx } from "./ui";
import { api } from "../lib/api";
import { daysUntil, fmtExpiry, inr, inrCompact, num, parseDate } from "../lib/format";

// Validated categorical slots (dataviz skill): PMBI = slot 1 blue, Private = slot 2 orange.
const CHART_COLORS = {
  light: { pmbi: "#257de0", private: "#f47230", grid: "#e7e7e7", axis: "#666666", surface: "#ffffff" },
  dark: { pmbi: "#338ced", private: "#e76624", grid: "#303030", axis: "#9c9c9c", surface: "#101828" },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDay = (iso) => {
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

function KpiTile({ icon: Icon, label, value, sub, delta }) {
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
        <Icon className="w-4 h-4 text-gray-400" />
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
        {delta}
        <span>{sub}</span>
      </div>
    </Card>
  );
}

function Delta({ current, previous }) {
  if (!previous) return null;
  const pct = ((current - previous) / previous) * 100;
  const up = pct >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx("inline-flex items-center font-medium", up ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
      <Icon className="w-3.5 h-3.5" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}

function TrendTooltip({ active, payload, colors }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg px-3 py-2.5 text-xs min-w-[170px]">
      <div className="font-semibold text-gray-900 dark:text-gray-100 mb-1.5">
        {shortDay(row.day)} · {row.orders} order{row.orders !== 1 ? "s" : ""}
      </div>
      {[
        ["PMBI", row.pmbi, colors.pmbi],
        ["Private", row.private, colors.private],
      ].map(([label, v, c]) => (
        <div key={label} className="flex items-center justify-between gap-4 py-0.5 text-gray-600 dark:text-gray-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} />
            {label}
          </span>
          <span className="tabular">{inr(v, 0)}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4 pt-1.5 mt-1 border-t border-gray-100 dark:border-gray-800 font-semibold text-gray-900 dark:text-gray-100">
        <span>Billed</span>
        <span className="tabular">{inr(row.revenue, 0)}</span>
      </div>
    </div>
  );
}

function SalesTrend({ daily, theme }) {
  const [asTable, setAsTable] = useState(false);
  const colors = CHART_COLORS[theme === "dark" ? "dark" : "light"];
  const totals = daily.reduce((a, d) => ({ pmbi: a.pmbi + d.pmbi, private: a.private + d.private }), { pmbi: 0, private: 0 });
  const hasData = daily.some((d) => d.orders > 0);

  return (
    <Card className="xl:col-span-2 flex flex-col">
      <CardHeader
        title="Daily sales — last 30 days"
        description="Split by bill type, before discount"
        action={
          hasData && (
            <div className="flex p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs">
              {[
                [false, "Chart"],
                [true, "Table"],
              ].map(([v, label]) => (
                <button
                  key={label}
                  onClick={() => setAsTable(v)}
                  className={cx(
                    "px-2.5 h-6 rounded-md font-medium",
                    asTable === v ? "bg-white dark:bg-gray-950 shadow-sm text-gray-900 dark:text-gray-100" : "text-gray-500"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )
        }
      />
      {!hasData ? (
        <EmptyState icon={TrendingUp} title="No sales in the last 30 days" description="The trend appears once bills are generated." />
      ) : (
        <>
          {/* Legend with totals — identity never relies on color alone */}
          <div className="flex gap-6 px-5 pb-2 text-xs text-gray-600 dark:text-gray-300">
            {[
              ["PMBI", totals.pmbi, colors.pmbi],
              ["Private", totals.private, colors.private],
            ].map(([label, v, c]) => (
              <span key={label} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} />
                {label} <strong className="font-semibold text-gray-900 dark:text-gray-100 tabular">{inrCompact(v)}</strong>
              </span>
            ))}
          </div>
          {asTable ? (
            <div className="max-h-[260px] overflow-auto mx-5 mb-4 rounded-lg border border-gray-100 dark:border-gray-800">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-gray-50 dark:bg-gray-800 text-gray-500">
                  <tr>
                    <th className="text-left px-3 py-1.5 font-medium">Day</th>
                    <th className="text-right px-3 py-1.5 font-medium">Orders</th>
                    <th className="text-right px-3 py-1.5 font-medium">PMBI</th>
                    <th className="text-right px-3 py-1.5 font-medium">Private</th>
                    <th className="text-right px-3 py-1.5 font-medium">Billed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800 tabular">
                  {[...daily].reverse().map((d) => (
                    <tr key={d.day}>
                      <td className="px-3 py-1.5">{shortDay(d.day)}</td>
                      <td className="px-3 py-1.5 text-right">{d.orders}</td>
                      <td className="px-3 py-1.5 text-right">{inr(d.pmbi, 0)}</td>
                      <td className="px-3 py-1.5 text-right">{inr(d.private, 0)}</td>
                      <td className="px-3 py-1.5 text-right font-medium">{inr(d.revenue, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-[260px] px-2 pb-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 12, left: 4, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke={colors.grid} />
                  <XAxis
                    dataKey="day"
                    tickFormatter={shortDay}
                    tick={{ fill: colors.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: colors.grid }}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v) => inrCompact(v)}
                    tick={{ fill: colors.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    cursor={{ fill: theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }}
                    content={<TrendTooltip colors={colors} />}
                  />
                  {/* 1px surface stroke on each segment gives the 2px gap between stacked fills */}
                  <Bar dataKey="pmbi" stackId="s" fill={colors.pmbi} stroke={colors.surface} strokeWidth={1} maxBarSize={22} isAnimationActive={false} />
                  <Bar dataKey="private" stackId="s" fill={colors.private} stroke={colors.surface} strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function SalesMix({ month, theme }) {
  const colors = CHART_COLORS[theme === "dark" ? "dark" : "light"];
  const total = month.pmbi + month.private;
  const pmbiPct = total ? (month.pmbi / total) * 100 : 0;
  return (
    <Card className="flex flex-col">
      <CardHeader title="Sales mix — this month" description="Jan Aushadhi (PMBI) vs private brands" />
      <div className="px-5 pb-5 flex-1 flex flex-col">
        {total === 0 ? (
          <EmptyState title="No sales this month yet" className="py-8" />
        ) : (
          <>
            <div className="flex h-3 rounded-full overflow-hidden gap-[2px] mt-1">
              <div style={{ width: `${pmbiPct}%`, background: colors.pmbi }} className="rounded-l-full" />
              <div style={{ width: `${100 - pmbiPct}%`, background: colors.private }} className="rounded-r-full" />
            </div>
            <div className="grid grid-cols-2 gap-4 mt-5">
              {[
                ["PMBI", month.pmbi, pmbiPct, month.pmbiBills, colors.pmbi],
                ["Private", month.private, 100 - pmbiPct, month.privateBills, colors.private],
              ].map(([label, v, pct, bills, c]) => (
                <div key={label}>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} />
                    {label}
                  </div>
                  <div className="text-xl font-semibold mt-1">{pct.toFixed(0)}%</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 tabular">
                    {inrCompact(v)} · {num(bills)} bills
                  </div>
                </div>
              ))}
            </div>
            <dl className="mt-auto pt-4 space-y-2.5 border-t border-gray-100 dark:border-gray-800 text-sm">
              {[
                ["Orders", num(month.orders)],
                [
                  "Orders needing both bills",
                  `${num(month.bothBills)} (${month.orders ? ((month.bothBills / month.orders) * 100).toFixed(0) : 0}%)`,
                ],
                ["Average order", inr(month.orders ? month.revenue / month.orders : 0, 0)],
                ["Discounts given", inr(month.discount, 0)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
                  <dd className="font-medium tabular">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </Card>
  );
}

function ListCard({ title, description, action, children, empty }) {
  return (
    <Card className="flex flex-col">
      <CardHeader title={title} description={description} action={action} />
      <div className="flex-1">{empty ? <EmptyState title={empty} className="py-8" /> : <ul className="divide-y divide-gray-100 dark:divide-gray-800">{children}</ul>}</div>
    </Card>
  );
}

export default function Dashboard({ theme, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/dashboard")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="p-5"><Alert>{error}</Alert></div>;
  if (!data) return <LoadingBlock label="Loading dashboard…" />;

  const { today, yesterday, month, daily, inventory, lowStockItems, expiry, expiringItems, topSellers } = data;
  const marginPct = month.revenue > 0 ? (month.grossProfit / month.revenue) * 100 : 0;
  const atRiskValue = expiry.expired.value + expiry.d30.value + expiry.d60.value + expiry.d90.value;
  const avgBill = month.orders ? month.revenue / month.orders : 0;
  const now = new Date();

  return (
    <div className="p-5 pb-10">
      <PageHeader
        title="Dashboard"
        description={`${now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}
        actions={
          <Button variant="primary" icon={ReceiptText} onClick={() => onNavigate("billing")}>
            New bill
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
        <KpiTile
          icon={IndianRupee}
          label="Today's sales"
          value={inr(today.revenue, 0)}
          delta={<Delta current={today.revenue} previous={yesterday.revenue} />}
          sub={`${today.orders} bills${yesterday.revenue ? " vs yesterday" : ""}`}
        />
        <KpiTile
          icon={TrendingUp}
          label="This month"
          value={inrCompact(month.revenue)}
          sub={`${num(month.orders)} orders · avg ${inr(avgBill, 0)}`}
        />
        <KpiTile
          icon={Percent}
          label="Gross margin (month)"
          value={month.revenue > 0 ? `${marginPct.toFixed(1)}%` : "—"}
          sub={`${inrCompact(month.grossProfit)} profit after discounts`}
        />
        <KpiTile
          icon={CalendarClock}
          label="Stock at expiry risk"
          value={inrCompact(atRiskValue)}
          sub={`${expiry.expired.products} expired · ${expiry.d30.products + expiry.d60.products + expiry.d90.products} within 90 days`}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <SalesTrend daily={daily} theme={theme} />
        <SalesMix month={month} theme={theme} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        <ListCard
          title="Reorder soon"
          description={`${inventory.outOfStock} out of stock · ${inventory.lowStock} low (≤ ${data.lowStockThreshold})`}
          action={<Button size="sm" variant="ghost" onClick={() => onNavigate("inventory")}>View all</Button>}
          empty={lowStockItems.length === 0 && "Everything is well stocked"}
        >
          {lowStockItems.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-5 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{p.name}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{p.supplier}</div>
              </div>
              {p.current_stock <= 0 ? (
                <StatusPill tone="critical">Out of stock</StatusPill>
              ) : (
                <StatusPill tone="warning">{p.current_stock} left</StatusPill>
              )}
            </li>
          ))}
        </ListCard>

        <ListCard
          title="Expiring soon"
          description="Sell first or return to supplier"
          empty={expiringItems.length === 0 && "Nothing expires in the next 90 days"}
        >
          {expiringItems.map((p) => {
            const d = daysUntil(p.expiry_date);
            return (
              <li key={p.id} className="flex items-center gap-3 px-5 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{p.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 tabular">
                    {fmtExpiry(p.expiry_date)} · {p.current_stock} units · {inr(p.current_stock * p.purchase_price, 0)}
                  </div>
                </div>
                {d < 0 ? (
                  <StatusPill tone="critical">Expired</StatusPill>
                ) : (
                  <StatusPill tone={d <= 30 ? "critical" : "warning"}>{d} days</StatusPill>
                )}
              </li>
            );
          })}
        </ListCard>

        <ListCard title="Top sellers" description="Last 30 days, by revenue" empty={topSellers.length === 0 && "No sales in the last 30 days"}>
          {topSellers.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-3 px-5 py-2.5">
              <span className="w-5 text-xs text-gray-400 tabular">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{p.name}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <CategoryBadge category={p.category} />
                  <span className="text-xs text-gray-500 dark:text-gray-400 tabular">{num(p.quantity)} sold</span>
                </div>
              </div>
              <span className="text-sm font-semibold tabular">{inr(p.revenue, 0)}</span>
            </li>
          ))}
        </ListCard>
      </div>

      {(inventory.outOfStock > 0 || expiry.expired.products > 0) && (
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-gray-500 dark:text-gray-400">
          {inventory.outOfStock > 0 && (
            <span className="flex items-center gap-1.5">
              <PackageX className="w-3.5 h-3.5 text-red-500" /> {inventory.outOfStock} products out of stock
            </span>
          )}
          {expiry.expired.products > 0 && (
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> {expiry.expired.products} expired products still in stock (
              {inr(expiry.expired.value, 0)})
            </span>
          )}
        </div>
      )}
    </div>
  );
}
