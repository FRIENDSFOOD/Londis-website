import { requireAdmin, requireBizAdmin } from "../../lib/access";
import { isBizId } from "../../../src/config/businesses";
import { json, type Handler } from "../../lib/env";
import { addDays, londonDay } from "../../lib/visits";

/** Admin: visitor numbers for the last N days (default 30, max 365). */
export const onRequestGet: Handler = async ({ request, env }) => {
  const b = new URL(request.url).searchParams.get("b");
  const biz = isBizId(b) ? b : null;
  if (b && !biz) return json({ error: "Unknown business" }, 404);
  const auth = biz ? await requireBizAdmin(request, env, biz) : await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!env.DB) return json({ error: "Storage is not set up" }, 503);

  const n = Math.min(365, Math.max(7, Number(new URL(request.url).searchParams.get("days")) || 30));
  const today = londonDay();
  const from = addDays(today, -(n - 1));
  const [days, pages, sources, first] = await env.DB.batch(biz ? [
    env.DB.prepare("SELECT day, views, visitors, mobile FROM biz_visit_days WHERE biz = ? AND day >= ? ORDER BY day").bind(biz, from),
    env.DB.prepare(
      "SELECT '/' AS path, SUM(views) AS views FROM biz_visit_days WHERE biz = ? AND day >= ? HAVING SUM(views) > 0 UNION ALL SELECT 'review-link' AS path, SUM(views) AS views FROM visit_pages WHERE path = ? AND day >= ? HAVING SUM(views) > 0",
    ).bind(biz, from, `review-link-${biz}`, from),
    env.DB.prepare(
      "SELECT source, SUM(visitors) AS visitors FROM biz_visit_sources WHERE biz = ? AND day >= ? GROUP BY source ORDER BY visitors DESC LIMIT 8",
    ).bind(biz, from),
    env.DB.prepare("SELECT MIN(day) AS first FROM biz_visit_days WHERE biz = ?").bind(biz),
  ] : [
    env.DB.prepare("SELECT day, views, visitors, mobile FROM visit_days WHERE day >= ? ORDER BY day").bind(from),
    env.DB.prepare(
      "SELECT path, SUM(views) AS views FROM visit_pages WHERE day >= ? GROUP BY path ORDER BY views DESC",
    ).bind(from),
    env.DB.prepare(
      "SELECT source, SUM(visitors) AS visitors FROM visit_sources WHERE day >= ? GROUP BY source ORDER BY visitors DESC LIMIT 8",
    ).bind(from),
    env.DB.prepare("SELECT MIN(day) AS first FROM visit_days"),
  ]);

  const byDay = new Map(
    (days.results as { day: string; views: number; visitors: number; mobile: number }[]).map((d) => [d.day, d]),
  );
  const series = Array.from({ length: n }, (_, i) => {
    const day = addDays(from, i);
    const d = byDay.get(day);
    return { day, visitors: d?.visitors ?? 0, views: d?.views ?? 0, mobile: d?.mobile ?? 0 };
  });
  const sum = (k: "visitors" | "views" | "mobile", last: number) => series.slice(-last).reduce((a, d) => a + d[k], 0);

  return json({
    today: { visitors: sum("visitors", 1), views: sum("views", 1) },
    week: { visitors: sum("visitors", 7), views: sum("views", 7) },
    period: { days: n, visitors: sum("visitors", n), views: sum("views", n), mobile: sum("mobile", n) },
    series,
    pages: pages.results,
    sources: sources.results,
    countingSince: (first.results[0] as { first: string | null } | undefined)?.first ?? null,
  });
};
