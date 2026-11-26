## The question
A consumer lender prices riskier borrowers with higher interest rates, on the promise that the extra interest pays for the extra defaults. A head of credit has to decide which risk segments to grow, reprice or tighten. This analysis asks one thing: once defaults, recoveries and fees are counted, how much of that promise did the lender actually collect, and where did it earn the most and the least?

## The data
Loans issued by LendingClub, a US peer-to-peer lender, between June 2007 and December 2011, as packaged for the Kaggle competition `loan-default-pred`. I use the labelled training file: 27,003 loans, 47 columns, every one of them finished (fully paid or charged off). One row in the main fact table is one loan.

Problems found, and what I did about each:

| Problem | Count | Decision |
|---|---|---|
| 60-month loans issued after March 2011 had not finished when the file was cut (last payment in the file: May 2016) | 3,415 loans, $59.2M | Left out of every analysis. Only those that had already defaulted or been repaid early are in the file, so 29.6% of them show as charged off against 12.6% for the rest, which would overstate losses |
| Free-text or identifying columns (`desc`, `title`, `emp_title`, `url`, `member_id`, `zip_code`) | 6 columns | Dropped before loading; they never reach the database |
| Loans where the amount funded differs from the amount requested | 1,267 | Use the amount funded: it is what the lender actually advanced |
| 2007 has very few loans | 185 | Merged with 2008 into one "2007-2008" group |
| 60-month loans exist only from 2010 | 26.7% of 2010 loans, 31.1% of 2011 | Compare terms only for loans issued January 2010 to March 2011 |
| Charged-off loans with no payment date recorded | 40 | Kept in every return; left out of "months to last payment" |
| Collection fee taken out of recoveries (whole file) | $331,841 of $2,604,177 recovered | Subtracted: the headline return is net of it |
| Test file without outcomes | 11,574 loans | Not used |

That leaves **23,588 loans and $232.9M funded**.

## Approach
The CSV loads as text into PostgreSQL after the six columns above are removed. Typing and cleaning happen in SQL staging (a value that cannot be read raises an error rather than becoming empty), one mart (`fct_loans`) holds one row per loan, and seven short queries feed the charts and the table below. Twenty-five automated checks gate the output: row count, unique loan ids, grades, terms, rates and issue dates in range, the shape of the raw text, no loan with principal still outstanding, cash received reconciling with principal plus interest plus late fees plus recoveries on every loan, the collection fee never exceeding recoveries, the headline cash column matching the staged data, and cash never above 1.25 times the scheduled payments.

Decisions that change the numbers:
- **The return is measured in cash, over the whole life of the loan.** *Net cash return* = (cash received - collection fee) / amount funded - 1. It is simple (no discounting, not annualised) because the data has no payment dates.
- **"Promised" is on the same basis.** Promised return = (monthly instalment x term) / amount funded - 1: what the lender would earn if every loan were repaid exactly as scheduled. I do not compare the annual interest rate with these totals: a yearly rate and a whole-life total are different units, and instalment loans never carry the full balance for the full term.
- **The shortfall is split in two.** Promised minus net = *lost to default* (charged-off loans) + *forgone early payoff* (loans repaid early, which paid less interest than scheduled). Early repayment is not a loss: the lender gets its capital back sooner.
- **A default is `loan_status = 1` as given** (charged off).
- **Terms are compared on default rates, not on returns.** A longer loan has more time to earn, so its simple return looks better without being better.
- **Groups with fewer than 100 loans are not charted**, such as grade G at 36 months (21 loans).

## Findings
Each finding: what we saw (with the numbers), why it matters, what to do, and any caveat.

### 1. The promise was only partly collected, and most of the shortfall is defaults
- **What we saw:** per dollar funded, grade A promised 12.0% over the life of the loan and paid 7.1%; grade C promised 24.9% and paid 10.5%; grade G promised 52.7% and paid 15.1%. Across all loans, 22.3% promised and 10.1% paid. Of grade A's 4.9-point shortfall, 3.0 points are defaults and 1.9 are early repayment; of grade G's 37.6 points, 28.6 are defaults and 9.0 are early repayment.
- **Why it matters:** the sticker rate on a risky grade overstates what the book earns, mainly because of charge-offs.
- **What to do:** recommendation 1.
- **Caveat:** part of the rising promise is term mix: 60-month loans are 3% of grade A and 68% of grade G, and they schedule more interest.

### 2. Riskier grades earned more in cash, but only a fraction of the extra they promised
- **What we saw:** net cash return was 7.1% for A, 10.5% for C, 13.5% for E, 18.1% for F and 15.1% for G. From grade A to G the promise grew by 40.7 points and the return by 8.0, about 20 cents per extra promised dollar, while the default rate rose five-fold, from 6.0% to 30.8%.
- **Why it matters:** there is a risk premium in this data, but it is modest for the risk carried.
- **What to do:** recommendation 1.
- **Caveat:** grades F and G rest on 387 and 133 loans, so I would not lean on the order between them. The rough annualised net return runs from 3.1% (A) to 6.2% (G) and is low for every grade, because it ignores that balances fall as loans are repaid.

### 3. A default is a slow loss, not a total one
- **What we saw:** 12.6% of loans (2,966 of 23,588) were charged off. A charged-off loan still returned 57 cents per dollar funded (a net loss of 43%), while a repaid loan earned 17.8%. And defaults arrive late: 64% of charged-off loans made a payment after month 12, and only 4.8% stopped within the first three months.
- **Why it matters:** a vintage's default count looks good for a year before the damage shows, so monitoring on charge-offs alone is slow.
- **What to do:** recommendation 3.

### 4. Long loans default more, in every grade where they can be compared
- **What we saw:** for loans issued January 2010 to March 2011, 9.8% of 36-month loans (7,782) and 21.1% of 60-month loans (3,206) were charged off. Inside the same grade the gap is 1.4 to 1.7 times: A 4.5% against 6.4%, B 9.6% against 16.2%, C 12.8% against 21.3%, D 16.4% against 23.0%, E 17.9% against 27.7%.
- **Why it matters:** the long loan carries a clearly higher default rate, and it is most of the riskiest grades (49% of grade E, 61% of F, 68% of G).
- **What to do:** recommendation 2.
- **Caveat:** for F and G there are too few 36-month loans to compare. The 60-month loan's simple return looks higher in every grade compared, but that only says it had more time to earn, not that it paid better per year.

### 5. Among 36-month loans, 2007-2008 was the worst vintage and 2010-2011 are flat
- **What we saw:** net cash return by issue year was 3.4% for 2007-2008 (17.0% charged off), 7.8% for 2009 (13.2%), 9.8% for 2010 (9.9%) and 9.3% for 2011 (10.6%).
- **Why it matters:** the crisis years were the problem, and later vintages settled near 10%.
- **What to do:** recommendation 3.
- **Caveat:** I use 36-month loans only because they have all finished, unlike 60-month loans issued after March 2011. Including those cut-off loans would have made 2011 look sharply worse (15.9% charged off against 12.8% for 2010), which is the data's limit, not a change in lending. I cannot say from this file how the late-2011 60-month loans ended.

### 6. Purpose spreads the returns
- **What we saw:** credit-card refinancing earned the most (11.9%, 3,221 loans); debt consolidation, 45% of all loans (10,716), earned 10.9%; medical earned 7.4% (448 loans). Small business earned the least: 2.7% on 1,004 loans and $11.8M funded, with 23.3% charged off.
- **Why it matters:** a weak purpose is hidden inside a grade-level view.
- **What to do:** recommendation 4.

## Recommendations
1. **Judge risk grades on cash collected, and split the shortfall.** For each grade, track the net cash return and how much of the gap to the promise is defaults versus early repayment, and set rates so the collected return, not the promised one, clears the cost of funds. Do not use "share of the promise collected" (60% for A, 42% for C, 29% for G here) as a performance target: it counts early repayment as a loss. Expected impact: it stops a grade looking attractive only because of its sticker rate; on this book the cash return ran from 7% to 18% across grades against promises of 12% to 53%. Measure: net cash return and lost-to-default share per grade, per quarter of issue.
2. **Treat the 60-month loan as its own product.** Its default rate is 1.4 to 1.7 times that of a 36-month loan in the same grade, and it makes up half or more of grades E to G. Cap its share in the riskiest grades or price it separately, and watch it separately. Expected impact: it is where the extra losses sit. Measure: default rate by term within each grade, per quarter.
3. **Monitor vintages by cash collected, not only by charge-offs.** Compare each new vintage's cumulative cash received at months 6, 12 and 18 with earlier ones, because 64% of charge-offs appear after month 12 and a vintage can look clean for a year. Measure: cumulative cash received as a share of the amount funded, by month since issue. This needs payment dates, which this data does not have.
4. **Look at small business and medical loans.** They earned the least (2.7% and 7.4%) in a book that earned 10.1% overall. As an upper bound (not a forecast), the same $11.8M of small-business loans earning the portfolio average would have brought in about $0.9M more. Measure: net cash return and default rate for these two purposes, each quarter.

## Limitations
- **Old, US, and a financial crisis.** These are loans from 2007 to 2011. Nothing here says what a lender in Indonesia, or anywhere today, would see.
- **A sample of unknown method, and finished loans only.** I left out the 60-month loans issued after March 2011 because their performing peers are missing from the file. If the file keeps only loans that were already finished in other ways too, returns could be biased in a direction I cannot measure from it.
- **Simple returns, not annualised.** With no payment dates I cannot compute a true annualised return. The rough figure ignores that instalment loans pay down their balance, so it understates the true yearly yield, and it should not be compared with the rate charged.
- **Gross lender cash.** No cost of funds, platform fee, tax or servicing cost is included, so none of this is profit.
- **No rejected applications.** I cannot say what a stricter approval cut-off would have changed, only how the approved loans performed.
- **Association, not cause.** Grade, term, purpose and vintage are tangled (riskier grades are mostly 60-month loans, for example). I describe patterns; I do not claim that a grade, term or purpose causes a loss.
- **Small groups.** Grades F and G, 36-month loans in the top grades and most single combinations rest on a few hundred loans or fewer; the exact order inside such groups is not reliable.
