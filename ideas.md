# Feature Brainstorm

## BUGS

## Uploads

- improve upload history to show date range of imported data

## Transactions

- sort transaction columns
- Bulk actions on visible transactions (e.g, categorize)
- remove/hide 'type' column. Not needed (can infer from amount)

## Categorization

- Assign category to all transactions matching criteria (vendor/description/etc)
- Add monthly average to category summary
- Randomize category color every load and after add

## Filters

- Filter by category (include/exclude) - including uncategorized
  - All
  - Uncategorized
  - (each category)
- Dynamic date filters based on existing data
- Add filter (checkbox style) for excluding; mostly for vendor, category
  - Ignore internal transfers (other transactions/categories)

## Enhanced data

- Extract vendor from description (difficult) - consider handling the same as category - allow user renaming
- Filter by vendor (add to year/month filters)
- Chart spending by vendor
- Define rules for identifying vendor - apply retroactively and proactively (same for categories)

## Recurring transactions (based on vendor)

- Show recurring transactions in table with overall and monthly average
- Define 'recurring' rule (appearing more than 3 times at regular intervals)

## Accounts

- CRUD for accounts
- Specify account when uploading data
- Associate transactions with account
- Filter by account
