-- OPTIONAL synthetic records, for a fresh demonstration project.
-- Run after schema.sql AND create_admin.sql. Does not create auth users.
begin;
do $$
declare
 staff uuid; item record; pid bigint; vid bigint; inv bigint; s1 bigint; s2 bigint; s3 bigint;
 sale_id bigint; i integer; v record; sold int; stamp timestamptz; po bigint; poi bigint; j int; received int; state text; supplier bigint;
begin
 select id into staff from public.profiles where role='Administrator' and is_active order by created_at limit 1;
 if staff is null then raise exception 'Create your administrator profile first'; end if;
 if exists(select 1 from public.products) or exists(select 1 from public.suppliers) or exists(select 1 from public.sales) then raise exception 'Seed only an empty business database'; end if;
 insert into public.categories(name,description) values('Accessories','Bags and accessories') on conflict do nothing;
 insert into public.suppliers(name,contact_person,email,phone,address,lead_time_days) values('Manila Textile Co.','Maria Reyes','orders@example.com','0917 555 0101','Manila',7) returning id into s1;
 insert into public.suppliers(name,contact_person,email,phone,address,lead_time_days) values('Loom & Line Supply','Paolo Tan','hello@example.com','0917 555 0102','Quezon City',10) returning id into s2;
 insert into public.suppliers(name,contact_person,email,phone,address,lead_time_days) values('Cottonworks PH','Clara Santos','sales@example.com','0917 555 0103','Makati',5) returning id into s3;
 for item in select * from (values
 ('TL-001','Essential Cotton Tee','Tops','Ivory','M',650,280,48),
 ('TL-002','Relaxed Denim Jeans','Bottoms','Indigo','32',1490,710,32),
 ('TL-003','Ribbed Tank Top','Tops','Oat','S',490,210,8),
 ('TL-004','Linen Midi Dress','Dresses','Sand','M',1890,850,14),
 ('TL-005','Canvas Work Jacket','Outerwear','Olive','L',2290,1200,4),
 ('TL-006','Wide Leg Trousers','Bottoms','Charcoal','M',1290,580,38),
 ('TL-007','Oversized Hoodie','Outerwear','Heather','L',1590,720,0),
 ('TL-008','Oxford Button-down','Tops','White','M',1190,520,25),
 ('TL-009','Soft Knit Cardigan','Outerwear','Cream','S',1390,640,17),
 ('TL-010','Canvas Everyday Tote','Accessories','Natural','One size',390,150,56),
 ('TL-011','Pleated Mini Skirt','Bottoms','Black','S',890,370,7),
 ('TL-012','Everyday Polo','Tops','Navy','L',790,340,21)) as q(sku,name,category,color,size,price,cost,closing)
 loop
  insert into public.products(category_id,name) values((select id from public.categories where name=item.category),item.name) returning id into pid;
  insert into public.product_variants(product_id,sku,size,color,selling_price,unit_cost,reorder_point,safety_stock) values(pid,item.sku,item.size,item.color,item.price,item.cost,8,3) returning id into vid;
  insert into public.inventory(variant_id,quantity_on_hand) values(vid,100);
  insert into public.inventory_transactions(variant_id,user_id,transaction_type,quantity_change,notes,created_at) values(vid,staff,'Adjustment',100,'Sample opening stock',now()-interval '190 days');
  supplier:=case when vid%3=0 then s1 when vid%3=1 then s2 else s3 end;
  insert into public.supplier_products(supplier_id,variant_id,unit_cost) values(supplier,vid,item.cost);
 end loop;
 for i in 1..104 loop
  select * into v from public.product_variants order by sku offset ((i*7)%12) limit 1;
  sold:=i%4+1; stamp:=now()-((i-1)*1.65)*interval '1 day';
  insert into public.sales(order_reference,channel,sale_date,status,recorded_by) values('DEMO-SL-'||lpad(i::text,4,'0'),case when i%3=0 then 'In-store' else 'Online' end,stamp,case when i%19=0 then 'Cancelled' else 'Completed' end,staff) returning id into sale_id;
  insert into public.sale_items(sale_id,variant_id,quantity,unit_price) values(sale_id,v.id,sold,v.selling_price);
  update public.inventory set quantity_on_hand=quantity_on_hand-sold,updated_at=stamp where variant_id=v.id;
  insert into public.inventory_transactions(variant_id,user_id,transaction_type,quantity_change,reference_type,reference_id,notes,created_at) values(v.id,staff,'Sale',-sold,'sale',sale_id,'Sample sale',stamp);
  if i%19=0 then
   update public.inventory set quantity_on_hand=quantity_on_hand+sold where variant_id=v.id;
   insert into public.inventory_transactions(variant_id,user_id,transaction_type,quantity_change,reference_type,reference_id,notes,created_at) values(v.id,staff,'Cancellation',sold,'sale',sale_id,'Sample cancellation',stamp+interval '1 minute');
  end if;
 end loop;
 for j in 1..4 loop
  state:=(array['Pending Approval','Ordered','Partially Received','Received'])[j];
  received:=case when j=3 then 12 when j=4 then 30 else 0 end;
  select * into v from public.product_variants order by sku offset (j+1) limit 1;
  insert into public.purchase_orders(po_number,supplier_id,status,expected_date,order_date,created_by,approved_by,created_at) values('DEMO-PO-'||j,s1,state,current_date+7,case when j>1 then current_date-7 else null end,staff,case when j>1 then staff else null end,now()-interval '10 days') returning id into po;
  insert into public.purchase_order_items(purchase_order_id,variant_id,quantity_ordered,quantity_received,unit_cost) values(po,v.id,30,received,v.unit_cost) returning id into poi;
  if received>0 then
   insert into public.purchase_order_receipts(purchase_order_item_id,received_quantity,received_by,notes) values(poi,received,staff,'Sample delivery');
   update public.inventory set quantity_on_hand=quantity_on_hand+received where variant_id=v.id;
   insert into public.inventory_transactions(variant_id,user_id,transaction_type,quantity_change,reference_type,reference_id,notes) values(v.id,staff,'Receipt',received,'purchase_order',po,'Sample delivery');
  end if;
 end loop;
 -- Reconcile final demonstration balances to the stock ledger.
 for item in select * from (values ('TL-001',48),('TL-002',32),('TL-003',8),('TL-004',14),('TL-005',4),('TL-006',38),('TL-007',0),('TL-008',25),('TL-009',17),('TL-010',56),('TL-011',7),('TL-012',21)) as q(sku,closing) loop
  select variant.id,i.quantity_on_hand into vid,inv from public.product_variants variant join public.inventory i on i.variant_id=variant.id where variant.sku=item.sku;
  if inv<>item.closing then
   update public.inventory set quantity_on_hand=item.closing,updated_at=now() where variant_id=vid;
   insert into public.inventory_transactions(variant_id,user_id,transaction_type,quantity_change,notes) values(vid,staff,'Adjustment',item.closing-inv,'Sample physical count');
  end if;
 end loop;
end $$;
commit;
