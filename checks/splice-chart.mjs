// One-off source edit: replace the CSS conic-gradient donut and its 4-row legend with DonutChart.
import { readFileSync, writeFileSync } from "node:fs";
const file = "src/components/money-app.tsx";
const src = readFileSync(file, "utf8");
const start = src.indexOf('                  <div className="donut-wrap">');
const legend = src.indexOf('                  <div className="category-legend">', start);
const end = src.indexOf("                  </div>\n", legend) + "                  </div>\n".length;
if (start < 0 || legend < 0 || end <= legend) throw Error("markers not found");
const replacement = `                  <DonutChart
                    items={breakdown.map((c) => ({
                      id: c.id,
                      label: catName(c.id),
                      amount: c.used,
                      color: c.color,
                    }))}
                    fmt={fmt}
                    t={t}
                    lang={lang}
                    title={t("Total spending")}
                    subtitle={dateText(from) + " – " + dateText(to)}
                    onOpen={(id) => go("transactions", { category: id })}
                  />
`;
writeFileSync(file, src.slice(0, start) + replacement + src.slice(end));
console.log("replaced", end - start, "chars");
