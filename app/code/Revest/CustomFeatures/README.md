# Revest_CustomFeatures – Wishlist Share Log (Assignment 1)

| | |
|---|---|
| **Module** | `Revest_CustomFeatures` |
| **Platform** | Magento Open Source 2.4.7-p8 (PHP 8.1+) |
| **Install path** | `app/code/Revest/CustomFeatures` |
| **Admin location** | Content → Wishlist Share Logs |

## 1. What it does

1. **Logging** – every time a logged-in customer shares a wishlist by email from the
   storefront (*My Wish List → Share Wish List*), one row is saved with:
   sender email, recipient email(s), customer ID, wishlist ID and the date/time.
2. **Admin grid** – *Content → Wishlist Share Logs* lists all logs, with sorting,
   filtering, column show/hide, paging and saved views.

### How it works (technical)

| Piece | File |
|---|---|
| Table `revest_wishlist_share_log` | `etc/db_schema.xml`, `etc/db_schema_whitelist.json` |
| Listens to core event `wishlist_share` (fired by Magento after the share email is sent) | `etc/frontend/events.xml` |
| Saves the row (errors are caught/logged so sharing never breaks) | `Observer/LogWishlistShare.php` |
| Admin menu / route / ACL | `etc/adminhtml/menu.xml`, `routes.xml`, `etc/acl.xml` |
| Grid page | `Controller/Adminhtml/ShareLog/Index.php`, `view/adminhtml/layout/revest_sharelog_index.xml` |
| Grid definition + data source | `view/adminhtml/ui_component/revest_wishlist_share_log_listing.xml`, `etc/di.xml` |

Database table:

| Column | Type | Meaning |
|---|---|---|
| `entity_id` | int, PK, auto-increment | Log ID |
| `customer_id` | int, nullable, indexed | Customer who shared |
| `wishlist_id` | int, nullable | Wishlist shared |
| `sender_email` | varchar(255) | Sender (customer) email |
| `recipient_emails` | text | Recipients, comma separated |
| `created_at` | timestamp, default `CURRENT_TIMESTAMP` | Date & time shared |

## 2. Requirements

- Magento Open Source 2.4.7-p8 (works on 2.4.x)
- Modules `Magento_Wishlist` and `Magento_Customer` enabled (default)
- Wishlist enabled: *Stores → Configuration → Customers → Wish List → General Options → Enabled = Yes*
- Email working. For local testing use [Mailpit](https://mailpit.axllent.org/)
  (the screenshots use `localhost:8025`)

## 3. Installation

### Option A – Manual (app/code)

Run from the Magento root (`magento247.loc` project folder):

```bash
# 1. Copy the module (the zip contains a folder called CustomFeatures)
mkdir -p app/code/Revest
unzip CustomFeatures.zip -d app/code/Revest/
# result must be: app/code/Revest/CustomFeatures/registration.php

# 2. Enable and install
php bin/magento module:enable Revest_CustomFeatures
php bin/magento setup:upgrade

# 3. Compile & clean (needed in production mode; harmless in developer mode)
php bin/magento setup:di:compile
php bin/magento setup:static-content:deploy -f
php bin/magento cache:clean
php bin/magento cache:flush
```

Fix permissions if needed (Linux): 
`sudo chown -R $USER:www-data app/code/Revest && sudo chmod -R 775 var generated pub/static`

### Option B – Composer path repository (optional)

```bash
composer config repositories.revest path ./packages/Revest_CustomFeatures
composer require revest/module-custom-features:@dev
php bin/magento setup:upgrade
```

### Verify installation

```bash
php bin/magento module:status Revest_CustomFeatures      # -> enabled
php bin/magento setup:db:status                          # -> "All modules are up to date"
mysql -u<user> -p<db> -e "DESCRIBE revest_wishlist_share_log;"
```

## 4. User guide

### 4.1 Customer: share a wishlist (storefront)

1. Log in to the storefront (e.g. `http://magento247.loc/`).
2. Add products to the wishlist (click the heart/“Add to Wish List” on a product).
3. Open **My Account → My Wish List** (`/wishlist/`) – screenshot `docs/screenshots/01-my-wishlist.png`.
4. Click **Share Wish List**.
5. Enter one or more email addresses **separated by commas**, add an optional message,
   and click **Share Wish List** – `02-share-form.png`.
6. Magento shows *“Your wish list has been shared.”* – `03-share-success.png`.
7. The recipient receives the email *“Take a look at <name>'s Wish List”* – `04-mailpit-email.png`.

Each submit of the form creates one log row (multiple recipients in one submit = one row,
addresses stored comma separated).

### 4.2 Admin: view the logs

1. Log in to the Magento Admin.
2. Go to **Content → Wishlist Share Logs** – `05-admin-menu.png`.
3. The grid shows ID, Customer ID, Wishlist ID, Sender Email, Recipient Emails,
   Shared Date & Time – `06-admin-grid.png`.

Grid features:

- **Filters** – ID/Customer ID/Wishlist ID ranges, sender/recipient text, date range
- **Columns** – show or hide columns
- **Default View** – save custom views
- **Sorting** – click a header (default: newest first)
- **Paging** – 20 / 30 / 50 / 100 / 200 per page

### 4.3 Admin permissions

*System → Permissions → User Roles → (role) → Role Resources* → tick
**Wishlist Share Logs** to let a role open the grid.

## 5. Testing checklist

| # | Step | Expected |
|---|---|---|
| 1 | Share wishlist to `a@x.com` | Success message, email in Mailpit, new row in grid |
| 2 | Share to `a@x.com, b@x.com` | One new row, recipients `a@x.com, b@x.com` |
| 3 | Share same list again | Another new row (every share logged) |
| 4 | Submit form with an invalid email | Magento error shown, **no** row added |
| 5 | Filter grid by sender email / date | Only matching rows |
| 6 | Role without the resource opens grid URL | “Sorry, you need permissions…” |

DB check: `SELECT * FROM revest_wishlist_share_log ORDER BY entity_id DESC;`

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| Menu item missing | `php bin/magento cache:flush`, log out/in of admin; check module enabled |
| Table not created | `php bin/magento setup:upgrade`; check `module:status` |
| Grid empty / “Something went wrong” | `cache:flush`, `setup:di:compile`; check `var/log/exception.log` |
| No row after sharing | Confirm you are logged in and wishlist ID exists; check `var/log/system.log` for “wishlist share log failed” |
| Email not received | Check SMTP/Mailpit config; the log is written after Magento sends the share email |
| 404 on admin grid | Admin URL uses `/admin_xxx/revest/sharelog/index/` – clear cache |

## 7. Uninstall

```bash
php bin/magento module:disable Revest_CustomFeatures
rm -rf app/code/Revest/CustomFeatures
php bin/magento setup:upgrade
mysql -u<user> -p<db> -e "DROP TABLE IF EXISTS revest_wishlist_share_log;"
php bin/magento cache:flush
```

## 8. Changelog (final review)

- Fixed ACL mismatch: grid now uses `Revest_CustomFeatures::sharelog` (same as menu/controller/acl.xml).
- Observer wrapped in try/catch with logger so a DB error can never break the customer's share.
- Added `etc/db_schema_whitelist.json` (required by declarative schema) and an index on `customer_id`.
- Added `composer.json`; cleaned whitespace in XML string values.
- Moved screenshots and PDF to `docs/`.
