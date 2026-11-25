## The question
Olist is a Brazilian marketplace that connects small sellers to shoppers. Its head of growth has to decide where the next marketing budget goes: winning more new customers, fixing delivery, or trying to bring buyers back. This analysis asks two things. Where does the growth actually come from, and does a bad delivery cost the marketplace its repeat buyers?

## The data
Olist's public dataset on Kaggle: 99,441 orders placed between September 2016 and October 2018, with items, payments, reviews, products and sellers (CC BY-NC-SA 4.0). One row in the main fact table is one order; the customer is identified by `customer_unique_id`, because Olist issues a new `customer_id` for every order.

Problems found, and what I did about each:

| Problem | Count | Decision |
|---|---|---|
| Orders with no item lines | 775 | Not a sale; left out of revenue |
| Canceled or unavailable orders that still have items | 467 | Not a sale; left out |
| Orders outside the complete months (2016, and Sep-Oct 2018 where the extract is cut off) | 294 | Left out; the sales window is Jan 2017 to Aug 2018 |
| Reviews: one order with several reviews, and repeated review ids | 551 orders | Keep the most recently answered review per order |
| Product categories with no English translation, or no category at all | 13 categories, 610 products | Fall back to the Portuguese name, or "unknown" |
| "Delivered" orders with no delivery date | 8 | Left out of lateness figures only |

That leaves **97,905 sales from 94,703 customers**.

## Approach
Raw CSVs load as text into PostgreSQL; typing and cleaning happen in SQL staging tables; three marts carry the rules (`fct_order_items`, `fct_orders`, `fct_customers`). Every figure below comes from one of six short SQL queries, and 16 automated checks gate the export (row counts against the dataset description, unique keys, no gaps in each customer's order numbering, and two reconciliations).

Decisions that change the numbers:
- **Order value is items plus freight.** Customer payments are 1.03% higher (R$16.01M against R$15.84M), which is consistent with instalment interest; I treated payments only as a cross-check.
- **A repeat buyer is someone with a second sale in the window**, and "comes back" is measured within 90 days, using only customers whose first order is at least 90 days before the end of the data (76,489 customers). Counting recent customers would make late cohorts look worse simply because we watched them for less time.
- **Late means delivered after the date promised at checkout.**

## Findings
**1. Growth is bought, not kept.** First orders bring in 97% of revenue; returning customers bring 3.0% (R$466k of R$15.68M). Only 3.0% of customers (2,874 of 94,703) ever placed a second order. Monthly revenue grew from R$137k in January 2017 to R$1.0-1.2M a month from January 2018, and nearly all of that is new customers. → *Why it matters:* revenue only holds if acquisition keeps running. → *What to do:* judge growth by the cost of winning a customer, not by revenue alone (recommendation 3).

**2. No cohort comes back, and it does not get better with time.** Each month's new customers buy again within 90 days at 1.6-3.9%, with no upward trend; the most recent fully observed cohort (May 2018) is at 1.6%. → *Why it matters:* there is no retention engine to lean on yet. → *What to do:* test one directly (recommendation 2).

**3. Late delivery is what produces bad reviews.** 9.2% of on-time orders get a 1-2 star review. For orders more than a week late it is 78.4%. Late orders are 8.1% of deliveries but account for 34% of all 1-2 star reviews. → *Why it matters:* delivery is the one lever with a clear, large effect on customer sentiment. → *What to do:* recommendation 1.

**4. Delivery broke down at peak times.** The late rate was 14.3% for November 2017 orders (the Black Friday month, when revenue jumped 53% on the month before, from R$765k to R$1.17M) and reached 21.4% for March 2018 orders, against a typical 3-8% in other months. Average review score fell to 3.76 in March 2018, from 4.2-4.3 in calm months. → *Why it matters:* the platform sold more than its logistics could deliver on time. → *What to do:* recommendation 1.

**5. A bad experience does not show up in who returns.** This is the finding I expected to go the other way. Customers whose first order arrived late bought again within 90 days at 2.1% (137 of 6,597), against 2.3% for those on time. First-order review score shows no pattern either: 1 star 2.4%, 5 stars 2.4%. With a sample this size the 0.25 point gap is within noise (about 0.2 points of sampling error). → *Why it matters:* I cannot claim late deliveries cost repeat purchases in this data, so spending on delivery should be justified by reviews and reputation, not by retention. → *What to do:* recommendation 2.

## Recommendations
1. **Protect peak periods first.** Set delivery promises from real carrier capacity before Black Friday and other peaks, and cap or slow promotions when the late rate passes a threshold. Expected impact: late orders are 8% of deliveries but 34% of all bad reviews, so bringing peak-month lateness back to normal removes a large part of them. Measure: monthly late rate under 6% and the share of 1-2 star reviews.
2. **Test retention with an experiment, not an assumption.** Offer a randomly chosen half of new customers a post-purchase incentive and compare 90-day repeat rates. This data cannot say what drives repeat buying, and an experiment can. Rough size of the prize: doubling the repeat rate from 3.0% to 6.0% at the same order size would lift revenue by about 3% (around R$0.5M over these 20 months), so it only pays if the incentive is cheap. Measure: 90-day repeat rate, treatment against control.
3. **Add acquisition cost to this picture.** With 97% of revenue from first orders, the question that decides the budget is what each new customer costs by channel. That data is not in this dataset; it is the next thing to pull in.

## Limitations
- **Observation window.** Twenty months of data cannot show long-cycle repurchase (appliances, furniture); a 3% repeat rate may understate buyers who return after more than a year.
- **Orders still in transit.** Late rates only count delivered orders; the most recent months (August 2018 especially) exclude parcels not yet delivered, which are likely to be the late ones.
- **Identity.** `customer_unique_id` is Olist's own matching; the same person using two accounts would count as two customers, which would understate repeat purchasing.
- **Association, not cause.** Findings 3 and 5 compare groups of orders; late deliveries may cluster in regions or categories that also review harshly.
- **Anonymised and old.** The data is a published extract (2016-2018); sellers, customers and amounts are anonymised, and conditions today may differ.
- **No cost data.** Margin, acquisition cost and delivery cost are not available, so none of the recommendations is sized in profit.
