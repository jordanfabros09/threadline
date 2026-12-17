process.on("uncaughtException", (e) => {
  console.error("SQL ERROR", e.message, e.code, e.where, e.detail);
  process.exit(1);
});
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const db = await PGlite.create();
const p = fileURLToPath(new URL("../supabase/", import.meta.url));
const assert = (v, m) => {
  if (!v) throw Error(m);
};
const val = async (q) => (await db.query(q)).rows[0];
await db.exec(
  `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; insert into auth.users values('00000000-0000-0000-0000-000000000001','admin@example.com'),('00000000-0000-0000-0000-000000000002','sales@example.com');`,
);
await db.exec(fs.readFileSync(p + "schema.sql", "utf8"));
console.log("schema installed");
await db.exec(
  fs
    .readFileSync(p + "create_admin.sql", "utf8")
    .replace("YOUR_ADMIN_EMAIL@example.com", "admin@example.com"),
);
await db.exec(fs.readFileSync(p + "seed.sql", "utf8"));
console.log("seed installed");
assert(
  (await val("select count(*)::int c from public.sales")).c === 104,
  "seed sales count",
);
assert(
  (
    await val(
      "select count(*)::int c from public.inventory i where i.quantity_on_hand<>(select sum(quantity_change) from public.inventory_transactions t where t.variant_id=i.variant_id)",
    )
  ).c === 0,
  "ledger reconcile",
);
await db.exec(
  "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);",
);
await db.query(
  "select public.save_staff('sales@example.com','Sales Rep','Sales Staff',true)",
);
const v = await val(
  "select variant_id,quantity_on_hand from public.inventory where quantity_on_hand>10 limit 1",
);
const sid = (
  await val(
    `select public.record_sale('Online','TEST-SALE','[{"variant_id":${v.variant_id},"quantity":2}]') id`,
  )
).id;
assert(
  (
    await val(
      "select quantity_on_hand q from public.inventory where variant_id=" +
        v.variant_id,
    )
  ).q ===
    v.quantity_on_hand - 2,
  "sale deduction",
);
await db.query(`select public.cancel_sale(${sid},'test cancellation')`);
assert(
  (
    await val(
      "select quantity_on_hand q from public.inventory where variant_id=" +
        v.variant_id,
    )
  ).q === v.quantity_on_hand,
  "cancellation restores",
);
const po = (
  await val(
    `select public.create_po((select min(id) from public.suppliers),current_date,'[{"variant_id":${v.variant_id},"quantity":10}]',true) id`,
  )
).id;
await db.query(`select public.transition_po(${po},'approve','test')`);
await db.query(`select public.transition_po(${po},'order','test')`);
const line = (
  await val(
    `select id from public.purchase_order_items where purchase_order_id=${po}`,
  )
).id;
await db.query(`select public.receive_po(${line},4,'first')`);
assert(
  (await val(`select status from public.purchase_orders where id=${po}`))
    .status === "Partially Received",
  "partial receipt",
);
await db.query(`select public.receive_po(${line},6,'final')`);
assert(
  (await val(`select status from public.purchase_orders where id=${po}`))
    .status === "Received",
  "full receipt",
);
assert(
  (
    await val(
      "select quantity_on_hand q from public.inventory where variant_id=" +
        v.variant_id,
    )
  ).q ===
    v.quantity_on_hand + 10,
  "receipt stock",
);
let denied = 0;
for (const q of [
  `select public.receive_po(${line},1,'over')`,
  `select public.record_sale('Online','OVER','[{"variant_id":${v.variant_id},"quantity":999999}]')`,
  "update public.inventory set quantity_on_hand=0",
]) {
  try {
    await db.query(q);
  } catch {
    denied++;
  }
}
assert(denied === 3, "blocked over-receipt, over-sale and direct write");
assert(
  (
    await val(
      "select count(*)::int c from public.sales where order_reference='OVER'",
    )
  ).c === 0,
  "failed sale atomic",
);
await db.exec(
  "select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false)",
);
try {
  await db.query("select public.adjust_stock(" + v.variant_id + ",1,'no')");
  throw Error("Sales staff permission error");
} catch (e) {
  assert(e.code === "42501", "sales denied stock adjustment");
}
assert(
  (await val("select count(*)::int c from public.profiles")).c === 1,
  "non-admin profile isolation",
);
await db.exec(
  "select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false)",
);
assert(
  (await val("select count(*)::int c from public.inventory")).c === 0,
  "unassigned staff RLS",
);
await db.exec("reset role; set role anon;");
try {
  await db.query("select * from public.inventory");
  throw Error("anonymous access unexpectedly allowed");
} catch (e) {
  assert(e.code === "42501", "anon denied");
}
console.log(
  "PASS: seed, stock ledger, role permissions, atomic sale, cancellation, partial/full receipts, overstock and RLS",
);
await db.close();
