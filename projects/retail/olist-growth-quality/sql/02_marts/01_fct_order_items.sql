-- Grain: one row per item line, with its category. Used for category revenue.
DROP TABLE IF EXISTS fct_order_items CASCADE;
CREATE TABLE fct_order_items AS
SELECT
    i.order_id,
    i.item_seq,
    i.seller_id,
    COALESCE(p.category, 'unknown') AS category,
    i.price,
    i.freight_value,
    i.price + i.freight_value       AS item_value
FROM stg_order_items i
LEFT JOIN stg_products p USING (product_id);
