/** Every IANA time zone the runtime knows, grouped by region, for the Settings and onboarding picker. */
const FALLBACK = [
  "Africa/Cairo",
  "Africa/Casablanca",
  "Africa/Algiers",
  "Africa/Tunis",
  "Africa/Khartoum",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Kuwait",
  "Asia/Qatar",
  "Asia/Bahrain",
  "Asia/Muscat",
  "Asia/Amman",
  "Asia/Beirut",
  "Asia/Baghdad",
  "Asia/Jerusalem",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Istanbul",
  "Europe/Moscow",
  "Pacific/Auckland",
];

function all(): string[] {
  try {
    const list = (
      Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
    ).supportedValuesOf?.("timeZone");
    if (list?.length) return list;
  } catch {}
  return FALLBACK;
}

/** Minutes east of UTC for a zone right now (daylight saving included). */
export function zoneOffset(zone: string, at = new Date()) {
  try {
    const part = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "longOffset",
    })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value;
    const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(part || "");
    if (!m) return 0;
    return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
  } catch {
    return 0;
  }
}

export function zoneLabel(zone: string) {
  const o = zoneOffset(zone);
  const sign = o < 0 ? "−" : "+";
  const abs = Math.abs(o);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0"),
    mm = String(abs % 60).padStart(2, "0");
  const place = zone.includes("/")
    ? zone.split("/").slice(1).join(" / ").replace(/_/g, " ")
    : zone;
  return `(UTC${sign}${hh}:${mm}) ${place}`;
}

const REGIONS = [
  "Africa",
  "America",
  "Antarctica",
  "Arctic",
  "Asia",
  "Atlantic",
  "Australia",
  "Europe",
  "Indian",
  "Pacific",
];

/** Zones grouped by region, each group sorted by current UTC offset then name; UTC listed on its own. */
export function timeZoneGroups(current?: string) {
  const zones = new Set(all());
  zones.add("UTC");
  if (current) zones.add(current);
  const groups = new Map<
    string,
    { id: string; label: string; offset: number }[]
  >();
  for (const id of zones) {
    const region =
      REGIONS.includes(id.split("/")[0]) && id.includes("/")
        ? id.split("/")[0]
        : "Other";
    if (!groups.has(region)) groups.set(region, []);
    groups
      .get(region)!
      .push({ id, label: zoneLabel(id), offset: zoneOffset(id) });
  }
  for (const list of groups.values())
    list.sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label));
  return [...groups.entries()].sort(
    (a, b) =>
      (a[0] === "Other" ? 1 : 0) - (b[0] === "Other" ? 1 : 0) ||
      a[0].localeCompare(b[0]),
  );
}

export const TIME_ZONES = all();
