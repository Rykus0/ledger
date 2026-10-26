# Feature Brainstorm

## BUGS

## Uploads

- User specified column structure and mapping to Ledger data

## Transactions

## Merchants

- Keep the original merchant name. All others matching that name will reuse this merchant instead of creating a new one.
- \*Merge merchants - original name becomes a list, update logic for managing and matching original names
- Randomize color for merchants, like categories

## Categorization

- Assign category to all transactions matching criteria (vendor/description/etc)
- Add monthly average to category summary
- Confirm before removing
- Assign category to merchant - all transactions for that merchant will also have that tag
  - do not add to transaction, merchant will have a categoryId. Merge this reference with transaction data
  - One category per merchant

## Filters

- Dynamic date filters based on existing data
- Exclusionary filters (not just include)

## Enhanced data

- Create function to identify transfer based on description
- Identify transfers, Expand 'type' to include 'transfer' and remove that from credit/debit.

## Budget and Planning

- Show monthly/yearly breakdown for each recurring expense by vendor - depends on number of years/months analyzed?
- Extract yearly recurring transactions
- Separate panel for budgeting using monthly income (selected sources)
- Transactions are selectable; only selected are displayed in the budget portion
- Allow adding transactions (debit), categories, or merchants to the budget
- Allow creating temporary transactions to add to budget
- Allow adjusting values (temporary), but initialize from data
- Summarize monthly average spending per category or merchant

## Accounts

- CRUD for accounts
- Specify account when uploading data
- Associate transactions with account
- Filter by account
