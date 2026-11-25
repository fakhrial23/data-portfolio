# Olist: growth that does not come back

> Where does a Brazilian marketplace's growth come from, and does a bad delivery cost it repeat buyers? Almost all revenue is from first-time buyers; late deliveries wreck reviews but barely move who comes back.

## Dataset
- Source: https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce | License: CC BY-NC-SA 4.0 | Period: Sep 2016 to Oct 2018 (analysed Jan 2017 to Aug 2018) | Size: 99,441 orders, 112,650 item lines

## How to run
```bash
# from the repo root; needs DATABASE_URL in .env (see .env.example)
# 1. download the Kaggle zip and unzip it into projects/retail/olist-growth-quality/data/raw/
uv run python -m shared.cli run retail/olist-growth-quality
```
Raw data is not committed (git-ignored). The Kaggle download needs a free account.

## Structure
- `sql/01_staging` casts and cleans raw text tables
- `sql/02_marts` builds `fct_order_items`, `fct_orders`, `fct_customers`
- `sql/03_analysis` one query per chart; each becomes `outputs/<name>.json`
- `python/` loading and 16 quality checks
- `case-study.md` the written story shown on the website

## Key findings
1. First orders bring 97% of revenue; only 3.0% of customers (2,874 of 94,703) ever bought twice.
2. Every monthly cohort comes back at 1.6-3.9% within 90 days, with no improving trend.
3. Orders more than a week late get a 1-2 star review 78% of the time, against 9% when on time.
4. The late rate hit 14% in Nov 2017 (Black Friday) and 21% in Mar 2018, against a typical 3-8%.
5. A late or badly reviewed first order does not change repeat rate (2.1% against 2.3%, within noise).
