/** Instagram follower audience (follower_demographics): [label, count] pairs, largest first. Shared by server and UI. */
export type Audience = { age?: [string, number][]; gender?: [string, number][]; city?: [string, number][]; country?: [string, number][] };

/** Percent shares of the top n entries. */
export function shares(rows: [string, number][] | undefined, n: number): [string, number][] {
  if (!rows?.length) return [];
  const total = rows.reduce((a, [, v]) => a + v, 0);
  return rows.slice(0, n).map(([k, v]) => [k, total ? Math.round((v / total) * 100) : 0]);
}

export const GENDER_LABEL: Record<string, string> = { F: "Women", M: "Men", U: "Not shared" };
