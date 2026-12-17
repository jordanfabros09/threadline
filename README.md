# Threadline — Clothing Inventory & Procurement Management System

A from-scratch replacement for the previous PHP/MySQL application. React + TypeScript + Vite on the frontend; Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS) and database RPC functions on the backend. No MySQL, PHP, phpMyAdmin, or XAMPP required. Currency is Philippine peso (PHP); date displays and report date filters use Asia/Manila.

## Quick preview (no Supabase credentials needed)

1. Install Node.js **22.12+** (or a current supported LTS) from https://nodejs.org.
2. Extract this zip, then open the extracted `threadline` folder in VS Code.
3. Open a terminal in that folder and run:

   ```sh
   npm install
   npm run dev
   ```

4. Open the local URL shown in the terminal (usually http://localhost:5173).
5. Click **Explore local demo**. The demo has 12 SKUs, 104 sales, three suppliers and four sample purchase orders. It supports local edits, sales, receiving and stock movements. This clearly marked demo mode stores changes only in this browser's local storage; it is not a Supabase login or connected database. Use Reset demo to restore the sample data.

## Connect the real Supabase backend

### 1. Create a fresh project
- Open https://supabase.com/dashboard and create a new project. Choose a nearby region and a strong database password.
- Use a new project or an empty schema because the installation script creates named application tables. Do not run it over existing production tables.

### 2. Create the 13 application tables
- In **SQL Editor**, create a new query. Open `supabase/schema.sql` from this project, copy its entire contents, and Run.
- This creates tables, foreign keys, checks, indexes, row-level policies and transactional RPC functions. You can see the tables in Table Editor.
- If your project has Data API disabled, enable it and expose the public schema. The SQL grants only permitted read/execute access.

### 3. Create your first real administrator
- In **Authentication → Users**, use Add user / Create user to make your own email and a unique strong password. Confirm the email for a test account if needed.
- Open `supabase/create_admin.sql`. Replace `YOUR_ADMIN_EMAIL@example.com` with the exact email you created and optionally replace System Administrator with your name. Paste the adjusted SQL into SQL Editor and Run. Keep your password out of all SQL and source files.
- In Authentication settings, disable public signups if the workspace is for internal staff only. Unassigned Auth accounts cannot access application records even if they manage to register.
- Optionally run `supabase/seed.sql` now, exactly once, for synthetic demonstration records. Skip this for an empty live business database.

### 4. Configure the frontend
- In the Supabase project, find the project URL and **publishable key** (a legacy anon key also works; see https://supabase.com/docs/guides/api/api-keys).
- Duplicate `.env.example` as a new file named `.env` in the root (next to package.json), and fill in the two values:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```

- Never use a service-role key, secret key or database password in a VITE_ environment variable. Publishable keys are intended for frontend use, but all real authorization is enforced by RLS and RPCs.
- Restart the Vite development server after changing .env (Ctrl+C, then npm run dev).
- Sign in using the administrator's email/password. You should now see “Supabase connected” instead of “Local demo.”

### 5. Create additional staff
- Create the staff member's email/password account in Supabase Authentication. A trusted administrator should handle first passwords or invitations outside the app.
- In Threadline, sign in as Administrator, choose Staff → Link staff account, and enter the exact Auth email, full name, role and Active status.
- To change a role or deactivate access, edit the staff record. The database prevents an administrator from disabling or demoting their own account. Auth account creation/deletion and password resets are managed in Supabase, not in the frontend.
- Staff with disabled/unassigned profiles cannot read business data or execute write functions.

## Workflows

| Module | Actions |
|---|---|
| Overview | Completed sales revenue and units for selected date range; six-month sales trend; stock health, inventory value, recent sales and restock priorities |
| Products | Add/edit categories; create style variants with unique SKU, size, color, sale price, cost, reorder threshold, safety stock; deactivate variants |
| Inventory | View on-hand balance and valuation; signed manual stock adjustment with required reason; inspect movement ledger |
| Sales | Record one or multiple items, enforcing sufficient stock; view line details; cancel with reason and restore stock |
| Suppliers | Create/edit supplier contacts and lead times; save SKU cost quotations |
| Purchase orders | Draft or submit a multi-item PO; manager/admin approves or rejects; procurement marks as ordered; authorized receiving staff record partial/full deliveries; prevent over-receiving |
| Reports | Date-filtered sales and top-selling SKU chart; current stock valuation; sales and inventory CSV exports |
| Staff | Administrator links existing Auth accounts, assigns roles and activates/deactivates staff |

### Access matrix
| Action | Administrator | Manager | Inventory staff | Sales staff | Procurement staff |
|---|---|---|---|---|---|
| Read dashboards/catalog/business records | Yes | Yes | Yes | Yes | Yes |
| Edit categories/variants | Yes | Yes | Yes | No | No |
| Adjust inventory | Yes | Yes | Yes | No | No |
| Record or cancel sales | Yes | Yes | No | Yes | No |
| Supplier & PO management | Yes | Yes | No | No | Yes |
| Approve/reject PO | Yes | Yes | No | No | No |
| Receive delivery | Yes | Yes | Yes | No | Yes |
| Manage staff access | Yes | No | No | No | No |

All roles can read business records for internal collaboration; staff contact details in profiles are restricted to the member themselves or administrators. All application mutations are via authenticated RPC, which checks the caller's active role; browser table insert/update/delete privileges are denied. Sales, cancellations and receipts are atomic database transactions. The system retains history instead of deleting stock-bearing records.

## Build and deploy
```sh
npm run build
npm run preview
```
The production output is in dist/. Deploy to your preferred static web host (e.g., Vercel, Netlify) using build command `npm run build`, output folder `dist`, and the same two VITE_ variables in the project's hosting settings. Update the Supabase Auth Site URL/allowed redirect URLs to match the host and use HTTPS. Do not commit .env. The connected backend requires internet access. The frontend uses system fonts if Google Fonts is unavailable.

## Database tables (13)
profiles (linked to auth.users), categories, products, product_variants, inventory, suppliers, supplier_products, sales, sale_items, inventory_transactions, purchase_orders, purchase_order_items, purchase_order_receipts. Auth credentials are managed by Supabase and are not stored by the application. ID sequences and foreign keys are database-managed.

## Verification and limitations
- TypeScript + Vite production build passed.
- Schema and seed were executed against local PGlite PostgreSQL, with mock Supabase Auth user/role plumbing. Verified 104 sample sales, ledger reconciliation, sale stock deductions/cancellation restoration, partial/full PO receipts, rejected overselling and over-receipt, rollback of failed sales, RLS, anonymous denial and restricted staff actions.
- Live Supabase Auth, REST data connection and deployment require your own configured Supabase project. They have not yet been tested against your account.
- A new single-location academic/starter system: does not migrate existing MySQL records, process customer payments, implement multi-warehouse stock, or create Auth accounts from the browser. Reports use loaded database records (with paginated retrieval); for larger deployments move reporting calculations/pagination to dedicated server queries and add backup/restore, audit of permission changes, and operational monitoring.
- Dashboard data reloads after successful mutations and via Refresh. It does not subscribe to live realtime notifications from other sessions.

### Repeat database smoke test (optional)
For developers, run `npm install --no-save @electric-sql/pglite` followed by `node tests/database-smoke.mjs`. It creates an isolated in-memory PostgreSQL database and simulates the Auth plumbing; it never connects to or modifies your Supabase account. This is not an end-to-end test of the hosted Auth/Data API.
- The compiled app also passed a simulated browser-DOM smoke test for the login screen, demo dashboard, all eight navigation modules and local stock adjustment. A full graphical browser inspection was unavailable in the build environment.
