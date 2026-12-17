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
export const demoProfile: Row = {
  id: "demo-admin",
  full_name: "Alex Morgan",
  email: "demo@threadline.local",
  role: "Administrator",
  is_active: true,
};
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
function buildDemo(): DB {
  const d = empty();
  d.profiles = [
    demoProfile,
    {
      id: "demo-manager",
      full_name: "Jamie Cruz",
      email: "jamie@example.com",
      role: "Manager",
      is_active: true,
    },
  ];
  d.categories = ["Tops", "Bottoms", "Dresses", "Outerwear", "Accessories"].map(
    (name, i) => ({ id: i + 1, name, description: "" }),
  );
  const items = [
    ["Essential Cotton Tee", "Tops", "Ivory", "M", 650, 280, 48],
    ["Relaxed Denim Jeans", "Bottoms", "Indigo", "32", 1490, 710, 32],
    ["Ribbed Tank Top", "Tops", "Oat", "S", 490, 210, 8],
    ["Linen Midi Dress", "Dresses", "Sand", "M", 1890, 850, 14],
    ["Canvas Work Jacket", "Outerwear", "Olive", "L", 2290, 1200, 4],
    ["Wide Leg Trousers", "Bottoms", "Charcoal", "M", 1290, 580, 38],
    ["Oversized Hoodie", "Outerwear", "Heather", "L", 1590, 720, 0],
    ["Oxford Button-down", "Tops", "White", "M", 1190, 520, 25],
    ["Soft Knit Cardigan", "Outerwear", "Cream", "S", 1390, 640, 17],
    [
      "Canvas Everyday Tote",
      "Accessories",
      "Natural",
      "One size",
      390,
      150,
      56,
    ],
    ["Pleated Mini Skirt", "Bottoms", "Black", "S", 890, 370, 7],
    ["Everyday Polo", "Tops", "Navy", "L", 790, 340, 21],
  ];
  items.forEach(([name, cat, color, size, price, cost, stock], i) => {
    let id = i + 1;
    d.products.push({
      id,
      name,
      category_id: d.categories.find((c) => c.name === cat)?.id,
      description: "",
    });
    d.product_variants.push({
      id,
      product_id: id,
      sku: "TL-" + String(id).padStart(3, "0"),
      size,
      color,
      selling_price: price,
      unit_cost: cost,
      reorder_point: 8,
      safety_stock: 3,
      is_active: true,
    });
    d.inventory.push({
      id,
      variant_id: id,
      quantity_on_hand: stock,
      updated_at: new Date().toISOString(),
    });
  });
  d.suppliers = [
    {
      id: 1,
      name: "Manila Textile Co.",
      contact_person: "Maria Reyes",
      email: "orders@example.com",
      phone: "0917 555 0101",
      address: "Manila",
      lead_time_days: 7,
    },
    {
      id: 2,
      name: "Loom & Line Supply",
      contact_person: "Paolo Tan",
      email: "hello@example.com",
      phone: "0917 555 0102",
      address: "Quezon City",
      lead_time_days: 10,
    },
    {
      id: 3,
      name: "Cottonworks PH",
      contact_person: "Clara Santos",
      email: "sales@example.com",
      phone: "0917 555 0103",
      address: "Makati",
      lead_time_days: 5,
    },
  ];
  d.supplier_products = d.product_variants.map((v, i) => ({
    id: i + 1,
    supplier_id: (i % 3) + 1,
    variant_id: v.id,
    unit_cost: v.unit_cost,
  }));
  for (let i = 0; i < 104; i++) {
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(i * 1.65));
    const id = i + 1;
    d.sales.push({
      id,
      order_reference: "SL-" + String(104 - i).padStart(4, "0"),
      channel: i % 3 === 0 ? "In-store" : "Online",
      sale_date: date.toISOString(),
      status: i % 19 === 18 ? "Cancelled" : "Completed",
      recorded_by: demoProfile.id,
    });
    const v = d.product_variants[(i * 7) % items.length];
    d.sale_items.push({
      id,
      sale_id: id,
      variant_id: v.id,
      quantity: (i % 4) + 1,
      unit_price: v.selling_price,
    });
  }
  ["Pending Approval", "Ordered", "Partially Received", "Received"].forEach(
    (status, i) => {
      const id = i + 1;
      d.purchase_orders.push({
        id,
        po_number: "PO-2026-" + String(id).padStart(3, "0"),
        supplier_id: (i % 3) + 1,
        status,
        created_at: new Date(Date.now() - i * 86400000 * 4).toISOString(),
        expected_date: today(),
        created_by: demoProfile.id,
        approval_notes: "",
      });
      d.purchase_order_items.push({
        id,
        purchase_order_id: id,
        variant_id: i + 3,
        quantity_ordered: 30,
        quantity_received:
          status === "Received" ? 30 : status === "Partially Received" ? 12 : 0,
        unit_cost: d.product_variants[i + 2].unit_cost,
      });
      if (i >= 2)
        d.purchase_order_receipts.push({
          id,
          purchase_order_item_id: id,
          received_quantity: status === "Received" ? 30 : 12,
          received_by: demoProfile.id,
          received_at: new Date().toISOString(),
          notes: "Demo delivery",
        });
    },
  );
  // Make the demo ledger reconcile with the displayed closing balances.
  for (const v of d.product_variants) {
    const completed = d.sale_items
      .filter(
        (x) =>
          x.variant_id === v.id &&
          d.sales.find((s) => s.id === x.sale_id)?.status === "Completed",
      )
      .reduce((a, x) => a + x.quantity, 0);
    const received = d.purchase_order_items
      .filter((x) => x.variant_id === v.id)
      .reduce((a, x) => a + x.quantity_received, 0);
    const opening = qty(d, v.id) + completed - received;
    if (opening !== 0)
      d.inventory_transactions.push({
        id: d.inventory_transactions.length + 1,
        variant_id: v.id,
        user_id: demoProfile.id,
        transaction_type: "Adjustment",
        quantity_change: opening,
        notes: "Demo opening stock",
        created_at: new Date(Date.now() - 190 * 86400000).toISOString(),
      });
  }
  for (const s of d.sales)
    for (const x of d.sale_items.filter((i) => i.sale_id === s.id)) {
      d.inventory_transactions.push({
        id: d.inventory_transactions.length + 1,
        variant_id: x.variant_id,
        user_id: demoProfile.id,
        transaction_type: "Sale",
        quantity_change: -x.quantity,
        reference_id: s.id,
        notes: "Demo sale",
        created_at: s.sale_date,
      });
      if (s.status === "Cancelled")
        d.inventory_transactions.push({
          id: d.inventory_transactions.length + 1,
          variant_id: x.variant_id,
          user_id: demoProfile.id,
          transaction_type: "Cancellation",
          quantity_change: x.quantity,
          reference_id: s.id,
          notes: "Demo cancellation",
          created_at: s.sale_date,
        });
    }
  for (const r of d.purchase_order_receipts) {
    const line = d.purchase_order_items.find(
      (x) => x.id === r.purchase_order_item_id,
    )!;
    d.inventory_transactions.push({
      id: d.inventory_transactions.length + 1,
      variant_id: line.variant_id,
      user_id: demoProfile.id,
      transaction_type: "Receipt",
      quantity_change: r.received_quantity,
      reference_id: line.purchase_order_id,
      notes: r.notes,
      created_at: r.received_at,
    });
  }
  return d;
}
const demoKey = "threadline-demo-v1";
export function getDemo(): DB {
  try {
    const data = localStorage.getItem(demoKey);
    if (data) return JSON.parse(data);
  } catch {}
  return buildDemo();
}
export function resetDemo() {
  localStorage.removeItem(demoKey);
  return getDemo();
}
export async function demoRpc(current: DB, fn: string, p: Row): Promise<DB> {
  const d: DB = structuredClone(current),
    id = (t: Table) => Math.max(0, ...d[t].map((x) => Number(x.id) || 0)) + 1,
    now = new Date().toISOString();
  const change = (
    v: number,
    delta: number,
    kind: string,
    notes: string,
    ref?: number,
  ) => {
    const inv = d.inventory.find((x) => x.variant_id === v);
    if (
      !inv ||
      !Number.isInteger(delta) ||
      !delta ||
      inv.quantity_on_hand + delta < 0
    )
      throw Error("Insufficient stock or invalid quantity.");
    inv.quantity_on_hand += delta;
    inv.updated_at = now;
    d.inventory_transactions.push({
      id: id("inventory_transactions"),
      variant_id: v,
      user_id: demoProfile.id,
      transaction_type: kind,
      quantity_change: delta,
      reference_id: ref,
      notes,
      created_at: now,
    });
  };
  const put = (t: Table, k: number | null, data: Row) => {
    const old = d[t].find((x) => x.id === k);
    if (old) {
      Object.assign(old, data);
      return old.id;
    }
    const n = id(t);
    d[t].push({ id: n, ...data });
    return n;
  };
  const validate = (lines: Row[]) => {
    if (
      !lines.length ||
      new Set(lines.map((l) => l.variant_id)).size !== lines.length ||
      lines.some(
        (l) =>
          !Number.isInteger(l.quantity) ||
          l.quantity <= 0 ||
          !d.product_variants.some((v) => v.id === l.variant_id && v.is_active),
      )
    )
      throw Error("Use unique active SKUs and positive whole quantities.");
  };
  switch (fn) {
    case "save_category":
      if (d.categories.some((c) => c.name === p.p_name && c.id !== p.p_id))
        throw Error("Category already exists.");
      put("categories", p.p_id, {
        name: p.p_name,
        description: p.p_description,
      });
      break;
    case "save_variant": {
      if (
        d.product_variants.some(
          (v) => v.sku === p.p_sku.toUpperCase() && v.id !== p.p_id,
        )
      )
        throw Error("SKU already exists.");
      const product = d.products.find(
        (x) => x.category_id === p.p_category && x.name === p.p_name,
      );
      const pid = put("products", product?.id ?? null, {
        category_id: p.p_category,
        name: p.p_name,
        description: p.p_description,
      });
      const vid = put("product_variants", p.p_id, {
        product_id: pid,
        sku: p.p_sku.toUpperCase(),
        size: p.p_size,
        color: p.p_color,
        selling_price: p.p_price,
        unit_cost: p.p_cost,
        reorder_point: p.p_reorder,
        safety_stock: p.p_safety,
        is_active: p.p_active,
      });
      if (!p.p_id)
        put("inventory", null, {
          variant_id: vid,
          quantity_on_hand: 0,
          updated_at: now,
        });
      break;
    }
    case "save_supplier":
      put("suppliers", p.p_id, {
        name: p.p_name,
        contact_person: p.p_contact,
        email: p.p_email,
        phone: p.p_phone,
        address: p.p_address,
        lead_time_days: p.p_lead,
      });
      break;
    case "save_supplier_product":
      put(
        "supplier_products",
        d.supplier_products.find(
          (x) => x.supplier_id === p.p_supplier && x.variant_id === p.p_variant,
        )?.id ?? null,
        {
          supplier_id: p.p_supplier,
          variant_id: p.p_variant,
          unit_cost: p.p_cost,
        },
      );
      break;
    case "adjust_stock":
      change(p.p_variant, p.p_delta, "Adjustment", p.p_notes);
      break;
    case "record_sale": {
      validate(p.p_items);
      if (
        p.p_reference &&
        d.sales.some((x) => x.order_reference === p.p_reference)
      )
        throw Error("Sale reference already exists.");
      const sid = id("sales");
      d.sales.push({
        id: sid,
        order_reference: p.p_reference || "SL-" + String(sid).padStart(4, "0"),
        channel: p.p_channel,
        sale_date: now,
        status: "Completed",
        recorded_by: demoProfile.id,
      });
      for (const item of p.p_items) {
        const v = d.product_variants.find((x) => x.id === item.variant_id)!;
        change(v.id, -item.quantity, "Sale", "Completed sale", sid);
        put("sale_items", null, {
          sale_id: sid,
          variant_id: v.id,
          quantity: item.quantity,
          unit_price: v.selling_price,
        });
      }
      break;
    }
    case "cancel_sale": {
      const s = d.sales.find((x) => x.id === p.p_sale);
      if (!s || s.status !== "Completed")
        throw Error("Sale already cancelled.");
      s.status = "Cancelled";
      for (const x of d.sale_items.filter((i) => i.sale_id === s.id))
        change(x.variant_id, x.quantity, "Cancellation", p.p_notes, s.id);
      break;
    }
    case "create_po": {
      validate(p.p_items);
      const po = id("purchase_orders");
      d.purchase_orders.push({
        id: po,
        po_number: "PO-" + String(po).padStart(4, "0"),
        supplier_id: p.p_supplier,
        status: p.p_submit ? "Pending Approval" : "Draft",
        expected_date: p.p_expected,
        created_at: now,
        created_by: demoProfile.id,
      });
      for (const x of p.p_items) {
        const cost =
          d.supplier_products.find(
            (q) =>
              q.supplier_id === p.p_supplier && q.variant_id === x.variant_id,
          )?.unit_cost ??
          d.product_variants.find((v) => v.id === x.variant_id)!.unit_cost;
        put("purchase_order_items", null, {
          purchase_order_id: po,
          variant_id: x.variant_id,
          quantity_ordered: x.quantity,
          quantity_received: 0,
          unit_cost: cost,
        });
      }
      break;
    }
    case "transition_po": {
      const po = d.purchase_orders.find((x) => x.id === p.p_po);
      const states: Row = {
        submit: ["Draft", "Pending Approval"],
        approve: ["Pending Approval", "Approved"],
        reject: ["Pending Approval", "Rejected"],
        order: ["Approved", "Ordered"],
      };
      if (!po || po.status !== states[p.p_action]?.[0])
        throw Error("Invalid order state.");
      po.status = states[p.p_action][1];
      po.approval_notes = p.p_notes;
      break;
    }
    case "receive_po": {
      const item = d.purchase_order_items.find((x) => x.id === p.p_item);
      const po = d.purchase_orders.find(
        (x) => x.id === item?.purchase_order_id,
      );
      if (
        !item ||
        !po ||
        !["Ordered", "Partially Received"].includes(po.status) ||
        p.p_quantity <= 0 ||
        item.quantity_received + p.p_quantity > item.quantity_ordered
      )
        throw Error("Invalid receipt quantity or order state.");
      item.quantity_received += p.p_quantity;
      put("purchase_order_receipts", null, {
        purchase_order_item_id: item.id,
        received_quantity: p.p_quantity,
        received_by: demoProfile.id,
        received_at: now,
        notes: p.p_notes,
      });
      change(item.variant_id, p.p_quantity, "Receipt", p.p_notes, po.id);
      po.status = d.purchase_order_items
        .filter((x) => x.purchase_order_id === po.id)
        .every((x) => x.quantity_received === x.quantity_ordered)
        ? "Received"
        : "Partially Received";
      break;
    }
    case "save_staff": {
      const user = d.profiles.find((x) => x.email === p.p_email);
      if (!user)
        throw Error("Demo mode can only edit its two sample staff accounts.");
      if (
        user.id === demoProfile.id &&
        (!p.p_active || p.p_role !== "Administrator")
      )
        throw Error("You cannot disable your own account.");
      Object.assign(user, {
        full_name: p.p_name,
        role: p.p_role,
        is_active: p.p_active,
      });
      break;
    }
    default:
      throw Error("Unknown action");
  }
  localStorage.setItem(demoKey, JSON.stringify(d));
  return d;
}
