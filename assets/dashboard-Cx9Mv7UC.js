import{r as e,t}from"./index-nHg904cG.js";import{t as n}from"./db-B1d9AWyJ.js";var r=e(((e,r)=>{var i=t(),a=n(),o=i.Router(),s=10,c=30;o.get(`/`,(e,t)=>{let n=e=>a.prepare(`SELECT COUNT(*) AS orders,
                COALESCE(SUM(grand_total), 0) AS revenue,
                COALESCE(SUM(pmbi_subtotal), 0) AS pmbi,
                COALESCE(SUM(private_subtotal), 0) AS private,
                COALESCE(SUM(discount_amount), 0) AS discount,
                COALESCE(SUM(CASE WHEN pmbi_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS pmbiBills,
                COALESCE(SUM(CASE WHEN private_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS privateBills,
                COALESCE(SUM(CASE WHEN pmbi_bill_number IS NOT NULL AND private_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS bothBills
         FROM sales WHERE ${e}`).get(),r=n(`date(created_at) = date('now', 'localtime')`),i=n(`date(created_at) = date('now', 'localtime', '-1 day')`),o=n(`strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')`),l=a.prepare(`SELECT COALESCE(SUM(si.quantity * p.purchase_price), 0) AS cost
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN products p ON p.id = si.product_id
       WHERE strftime('%Y-%m', s.created_at) = strftime('%Y-%m', 'now', 'localtime')`).get().cost,u=a.prepare(`SELECT date(created_at) AS day,
              SUM(pmbi_subtotal) AS pmbi,
              SUM(private_subtotal) AS private,
              SUM(grand_total) AS revenue,
              COUNT(*) AS orders
       FROM sales
       WHERE date(created_at) >= date('now', 'localtime', ?)
       GROUP BY day`).all(`-${c-1} days`),d=Object.fromEntries(u.map(e=>[e.day,e])),f=a.prepare(`SELECT date('now', 'localtime') AS d`).get().d,p=[],m=new Date(`${f}T00:00:00`);for(let e=c-1;e>=0;e--){let t=new Date(m);t.setDate(t.getDate()-e);let n=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,`0`)}-${String(t.getDate()).padStart(2,`0`)}`,r=d[n];p.push({day:n,pmbi:r?.pmbi||0,private:r?.private||0,revenue:r?.revenue||0,orders:r?.orders||0})}let h=a.prepare(`SELECT COUNT(*) AS products,
              COALESCE(SUM(MAX(current_stock, 0) * purchase_price), 0) AS stockValue,
              COALESCE(SUM(CASE WHEN current_stock <= 0 THEN 1 ELSE 0 END), 0) AS outOfStock,
              COALESCE(SUM(CASE WHEN current_stock > 0 AND current_stock <= ? THEN 1 ELSE 0 END), 0) AS lowStock
       FROM products`).get(s),g=a.prepare(`SELECT id, name, category, current_stock, supplier FROM products
       WHERE current_stock <= ? ORDER BY current_stock ASC, name LIMIT 8`).all(s),_=a.prepare(`SELECT
         CASE
           WHEN expiry_date < date('now', 'localtime') THEN 'expired'
           WHEN expiry_date <= date('now', 'localtime', '+30 days') THEN 'd30'
           WHEN expiry_date <= date('now', 'localtime', '+60 days') THEN 'd60'
           ELSE 'd90'
         END AS bucket,
         COUNT(*) AS products,
         SUM(current_stock * purchase_price) AS value
       FROM products
       WHERE expiry_date IS NOT NULL AND expiry_date != '' AND current_stock > 0
         AND expiry_date <= date('now', 'localtime', '+90 days')
       GROUP BY bucket`).all(),v={expired:{products:0,value:0},d30:{products:0,value:0},d60:{products:0,value:0},d90:{products:0,value:0}};_.forEach(e=>v[e.bucket]={products:e.products,value:e.value||0});let y=a.prepare(`SELECT id, name, category, current_stock, expiry_date, purchase_price FROM products
       WHERE expiry_date IS NOT NULL AND expiry_date != '' AND current_stock > 0
         AND expiry_date <= date('now', 'localtime', '+90 days')
       ORDER BY expiry_date ASC LIMIT 8`).all(),b=a.prepare(`SELECT si.product_name AS name, si.category, SUM(si.quantity) AS quantity, SUM(si.line_total) AS revenue
       FROM sale_items si JOIN sales s ON s.id = si.sale_id
       WHERE date(s.created_at) >= date('now', 'localtime', ?)
       GROUP BY si.product_id, si.product_name
       ORDER BY revenue DESC LIMIT 6`).all(`-${c-1} days`);t.json({today:r,yesterday:i,month:{...o,cogs:l,grossProfit:o.revenue-l},daily:p,inventory:h,lowStockItems:g,expiry:v,expiringItems:y,topSellers:b,lowStockThreshold:s})}),r.exports=o}));export default r();