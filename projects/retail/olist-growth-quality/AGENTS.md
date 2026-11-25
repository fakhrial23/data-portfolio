# Project guide: Olist growth and customer quality

Repo-wide rules are in the root `AGENTS.md` and `CONTEXT.md`; this file holds only what is specific to this project.

- **Business question:** Where does the marketplace's growth come from (new versus returning customers), and does a bad delivery cost it repeat buyers?
- **Audience / decision:** Head of growth, deciding where the next budget goes: acquisition, delivery, or retention.
- **Dataset:** Brazilian E-Commerce Public Dataset by Olist, https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce, CC BY-NC-SA 4.0 (non-commercial use only, which a portfolio is). Orders Sep 2016 to Oct 2018. Rows: orders 99,441; order items 112,650; customers 99,441 (96,096 unique people); payments 103,886; reviews 99,224; products 32,951; sellers 3,095. Geolocation (1M rows) is not loaded.
- **Grain of the main fact table:** `fct_orders` one row = one order. `fct_customers` one row = one customer (`customer_unique_id`) with at least one sale. `fct_order_items` one row = one item line.
- **Project-specific metric definitions:**
  - Sale = order with items, status not canceled/unavailable, purchased 2017-01 to 2018-08.
  - Order value = sum(price + freight_value) of items (decision: not the payment total, which is 1.03% higher).
  - Late = delivered after the estimated date; only for delivered orders with a delivery date.
  - Repeat within 90 days = second sale within 90 days of the first, measured only on customers whose first sale is at least 90 days before the last sale in the data.
- **Known data issues and how they are handled:** see the table in `case-study.md` (775 orders without items, 467 canceled with items, 294 outside the window, duplicate reviews, 13 untranslated categories, 8 delivered orders without a date).
- **Status / next step:** pipeline, 16 quality checks, 5 charts and case study built; status is `draft`. Before `published`: confirm the deliberate-bad-row test of the checks (see ADDING_A_PROJECT.md), trace 5 case-study numbers (done in the build session, repeat), then decide whether this is the one `featured` project (needs `headline`).
