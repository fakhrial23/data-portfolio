-- English category name from the translation table; 13 Portuguese categories have no translation
-- and 610 products have no category at all, so fall back instead of dropping rows.
DROP TABLE IF EXISTS stg_products CASCADE;
CREATE TABLE stg_products AS
SELECT
    p.product_id,
    COALESCE(t.product_category_name_english, p.product_category_name, 'unknown') AS category
FROM raw_products p
LEFT JOIN raw_category_translation t USING (product_category_name);
