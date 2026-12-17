import { createClient } from "@supabase/supabase-js";
export const roles = [
  "Administrator",
  "Manager",
  "Inventory Staff",
  "Sales Staff",
  "Procurement Staff",
] as const;
export type Role = (typeof roles)[number];
export type Row = Record<string, any>;
export const names = [
  "profiles",
  "categories",
  "products",
  "product_variants",
  "inventory",
  "suppliers",
  "supplier_products",
  "sales",
  "sale_items",
  "inventory_transactions",
  "purchase_orders",
  "purchase_order_items",
  "purchase_order_receipts",
] as const;
export type Table = (typeof names)[number];
export type DB = Record<Table, Row[]>;
export const empty = (): DB =>
  Object.fromEntries(names.map((n) => [n, []])) as unknown as DB;
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  url && key && !url.includes("YOUR_") && !key.includes("YOUR_")
    ? createClient(url, key)
    : null;
export async function allData(): Promise<DB> {
  if (!supabase) throw Error("Supabase is not configured.");
  const pairs = await Promise.all(
    names.map(async (table) => {
      const rows: Row[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase!
          .from(table)
          .select("*")
          .order("id")
          .range(offset, offset + 499);
        if (error) throw Error(table + ": " + error.message);
        rows.push(...data);
        if (data.length < 500) break;
      }
      return [table, rows];
    }),
  );
  return Object.fromEntries(pairs) as DB;
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(n || 0);
export const integer = (n: number) =>
  new Intl.NumberFormat("en-PH").format(n || 0);
export const day = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
      })
    : "—";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const dateKey = (d: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(d));
export const label = (db: DB, id: number) => {
  const v = db.product_variants.find((x) => x.id === id);
  return v
    ? db.products.find((p) => p.id === v.product_id)?.name +
        " · " +
        v.color +
        " / " +
        v.size
    : "Unknown SKU";
};
export const sku = (db: DB, id: number) =>
  db.product_variants.find((v) => v.id === id)?.sku || "—";
export const qty = (db: DB, id: number) =>
  Number(db.inventory.find((x) => x.variant_id === id)?.quantity_on_hand || 0);
export const saleTotal = (db: DB, id: number) =>
  db.sale_items
    .filter((x) => x.sale_id === id)
    .reduce((a, x) => a + x.quantity * Number(x.unit_price), 0);
export const poTotal = (db: DB, id: number) =>
  db.purchase_order_items
    .filter((x) => x.purchase_order_id === id)
    .reduce((a, x) => a + x.quantity_ordered * Number(x.unit_cost), 0);
export const shortRef = (s: string) =>
  s.length > 20 ? s.slice(0, 14).toUpperCase() : s;
