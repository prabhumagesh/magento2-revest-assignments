# Revest Quick View - Developer Installation & Technical Guide

Module: `Revest_QuickView` - Version 1.0.1

---

## 1. Requirements

| Item | Requirement |
|---|---|
| Magento | Open Source / Adobe Commerce **2.4.4 or later** (developed and tested on 2.4.7-p8) |
| PHP | 8.1, 8.2 or 8.3 |
| Theme | Luma or a Luma-based theme (product list calls `getProductDetailsHtml`) |
| GraphQL | Reachable at `<base-url>/graphql` (enabled by default) |
| Modules | Catalog, CatalogGraphQl, ConfigurableProduct, Checkout, Customer |
| Access | Shell access to the Magento root, permission to run `bin/magento` |

---

## 2. Installation

### 2.1 Manual install (`app/code`)

1. Make sure the module files end up in this exact path (folder names are case-sensitive on Linux):

   ```
   <magento-root>/app/code/Revest/QuickView/registration.php
   <magento-root>/app/code/Revest/QuickView/etc/module.xml
   ...
   ```

   If you received a zip whose top folder is `QuickView`, create the vendor folder and extract into it:

   ```bash
   cd <magento-root>
   mkdir -p app/code/Revest
   unzip QuickView.zip -d app/code/Revest/        # produces app/code/Revest/QuickView
   ```

   If the zip contains `app/code/Revest/QuickView`, extract it in the Magento root instead:

   ```bash
   cd <magento-root>
   unzip Revest_QuickView.zip
   ```

   Make sure there is **no extra nesting** such as `app/code/Revest/QuickView/QuickView`.

2. Set ownership/permissions to match your environment, for example:

   ```bash
   sudo chown -R www-data:www-data app/code/Revest     # adjust user:group
   ```

3. Enable and set up:

   ```bash
   php bin/magento module:enable Revest_QuickView
   php bin/magento setup:upgrade
   ```

4. Compile and deploy.

   **Developer / default mode**
   ```bash
   php bin/magento cache:flush
   ```
   (Static files are generated on demand. If CSS/JS do not appear, run the production commands below.)

   **Production mode**
   ```bash
   php bin/magento setup:di:compile
   php bin/magento setup:static-content:deploy -f            # add locales, e.g. en_US
   php bin/magento cache:flush
   ```

### 2.2 Composer install (optional)

The module has a `composer.json` (`revest/module-quick-view`). To install from a private repository or a local path:

```bash
composer config repositories.revest-quickview path /path/to/module-source
composer require revest/module-quick-view:1.0.1
php bin/magento module:enable Revest_QuickView
php bin/magento setup:upgrade
php bin/magento setup:di:compile
php bin/magento setup:static-content:deploy -f
php bin/magento cache:flush
```

(Place the module in a folder that contains `registration.php` and `composer.json` at its root.)

### 2.3 Verify the installation

1. Module status:

   ```bash
   php bin/magento module:status Revest_QuickView
   ```
   Expected: the module is listed under *enabled modules*.

2. GraphQL reachable:

   ```bash
   curl -s -X POST http://YOUR-DOMAIN/graphql \
     -H 'Content-Type: application/json' -H 'Store: default' \
     -d '{"query":"{ storeConfig { store_code base_url } }"}'
   ```
   Expected: JSON containing `"store_code":"default"`.

3. Admin setting exists: **Stores > Configuration > Revest > Quick View > General > Enable Quick View = Yes**.

4. Storefront: open a category page - a **Quick View** button appears under each product; click it and the modal shows the product.

5. Functional test: choose options, add to cart, confirm the cart counter updates without a page reload; press **Esc** to close.

### 2.4 Upgrade

```bash
# replace the module files, then
php bin/magento setup:upgrade
php bin/magento setup:di:compile                         # production
php bin/magento setup:static-content:deploy -f           # production
php bin/magento cache:flush
```
Hard-refresh the browser (Ctrl+F5) to avoid cached JavaScript.

### 2.5 Uninstall

```bash
php bin/magento module:disable Revest_QuickView
rm -rf app/code/Revest/QuickView
php bin/magento setup:upgrade
php bin/magento cache:flush
```
No database tables are created. The stored admin setting `revest_quickview/general/enabled` can stay in `core_config_data`, or be removed:

```sql
DELETE FROM core_config_data WHERE path = 'revest_quickview/general/enabled';
```

---

## 3. Architecture

```
Category page (PLP)
   |
   | 1. ProductListPlugin::afterGetProductDetailsHtml()  -> <button class="revest-quickview-button" data-product-sku=...>
   | 2. Layout catalog_category_view.xml -> loads css + init.phtml
   | 3. init.phtml -> x-magento-init -> Revest_QuickView/js/quick-view (config from QuickViewConfig ViewModel)
   v
Click on button
   |  quick-view.js: open modal, show spinner
   |  POST {base}/graphql  (query products(filter:{sku:{eq:$sku}}), header Store: <code>)
   v
Modal rendered (vanilla JS)
   |  Add to Cart click
   |  POST /revest_quickview/cart/add  (form_key, product_id, qty, super_attribute[])
   v
Controller\Cart\Add -> Magento\Checkout\Model\Cart::addProduct + save -> JSON
   |
   v
JS: customerData.invalidate(['cart']) + reload(['cart']) -> mini cart / counter refresh
(sections.xml also invalidates the 'cart' section for this action)
```

### 3.1 Files and responsibilities

| File | Responsibility |
|---|---|
| `Plugin/Catalog/ProductListPlugin.php` | Adds the Quick View button to each product card (frontend `di.xml`). |
| `ViewModel/QuickViewConfig.php` | Provides GraphQL URL, store code, add URL, cart URL and price format to JS; checks the admin setting. |
| `Model/Config.php` | Reads `revest_quickview/general/enabled`. |
| `Controller/Cart/Add.php` | AJAX add to cart (form-key validated), returns JSON. |
| `view/frontend/layout/catalog_category_view.xml` | Loads CSS and `init.phtml` on category pages. |
| `view/frontend/layout/catalogsearch_result_index.xml` | Same for search results (delete this file to restrict to category pages). |
| `view/frontend/templates/init.phtml` | Outputs the `x-magento-init` JSON. |
| `view/frontend/web/js/quick-view.js` | Modal component: GraphQL fetch, rendering, options logic, add to cart, keyboard and focus handling. |
| `view/frontend/web/css/quick-view.css` | Styling; responsive (bottom sheet at 600px and below). |
| `etc/frontend/sections.xml` | Invalidates the `cart` customer-data section on `revest_quickview/cart/add`. |
| `etc/adminhtml/system.xml`, `etc/acl.xml`, `etc/config.xml` | Admin on/off setting (default: enabled). |

---

## 4. GraphQL and endpoint reference

### 4.1 GraphQL query
The full query is in `docs/quickview.graphql`; variables example in `docs/quickview.variables.json`; a ready Postman collection is `docs/Revest_QuickView.postman_collection.json`.

Request:
```
POST /graphql
Content-Type: application/json
Store: <store view code>

{ "query": "<query>", "variables": { "sku": "WJ12" } }
```

### 4.2 Add to cart endpoint
```
POST /revest_quickview/cart/add
Content-Type: application/x-www-form-urlencoded; charset=UTF-8
X-Requested-With: XMLHttpRequest

form_key=...&product_id=...&qty=1&super_attribute[93]=49&super_attribute[144]=167
```
Responses: `{"success":true,"message":"..."}` (HTTP 200) or `{"success":false,"message":"..."}` (HTTP 400 / 500).

---

## 5. Customisation

| Goal | How |
|---|---|
| Change styling | Override in the theme: `app/design/frontend/<Vendor>/<theme>/Revest_QuickView/web/css/quick-view.css` |
| Change the button text/markup | Edit or replace the plugin `Plugin/Catalog/ProductListPlugin.php` (or add a plugin with a different `sortOrder`). |
| Button missing in a custom theme | In the theme's `Magento_Catalog/templates/product/list.phtml`, inside the product item add `<?= /* @noEscape */ $block->getProductDetailsHtml($_product) ?>` |
| Show more product data | Add fields to `QUERY` in `quick-view.js`, map them in `normalise()`, render them in `renderProduct()`. |
| Category pages only | Delete `layout/catalogsearch_result_index.xml`, flush cache. |
| Override the JS | Use a RequireJS `map` in the theme's `requirejs-config.js` to point `Revest_QuickView/js/quick-view` at your file, or a `mixins` config. |

---

## 6. Caching and performance

- The Quick View button is part of the product list HTML and is **full-page-cache safe** (no customer-specific data).
- GraphQL requests are POST requests and are not cached; one small request is made per click.
- Add to cart is a POST and is never cached; the form key is read from the `form_key` cookie (or the page's form key input).
- Varnish/Fastly/WAF rules must allow POST to `/graphql` and to `/revest_quickview/cart/add`.

---

## 7. Security

- Form-key validation on the add-to-cart endpoint.
- Server-side casting of IDs and quantity; Magento cart validation (stock, qty limits) is applied.
- All dynamic values are inserted with `textContent` or escaped; descriptions are reduced to plain text.
- Product data comes through Magento GraphQL, so visibility, website assignment and pricing rules are respected.

---

## 8. Debugging and troubleshooting

| Symptom | Check |
|---|---|
| No button | `module:status`; admin setting; cache flushed; theme template calls `getProductDetailsHtml`; page source contains `revest-quickview-button`. |
| Button visible but nothing happens | Browser console errors; `Revest_QuickView/js/quick-view.js` loads (Network tab); static content deployed (production). |
| "Unable to load product" | Network tab: the `/graphql` call - status code and response. Test it in Postman. Check web server/WAF/Varnish blocking POST. |
| `Store` header issues | `storeCode` in the init JSON must be a valid store view code. |
| Add to cart returns 400 "session expired" | `form_key` cookie missing/blocked; try with cookies enabled; check `Cookie Domain` configuration. |
| Mini cart not updating | Flush cache; ensure `etc/frontend/sections.xml` deployed; check console for JS errors. |
| CSS not applied | Static content deploy; clear `pub/static` and `var/view_preprocessed` (developer mode), flush cache. |
| Wrong price format | Locale and currency configuration of the store view. |

Logs: `var/log/exception.log`, `var/log/system.log`, and the browser console/network tabs.

Developer-mode quick reset:
```bash
rm -rf var/view_preprocessed/* pub/static/frontend/*
php bin/magento cache:flush
```

---

## 9. Test plan

| # | Test | Expected |
|---|---|---|
| 1 | Category page loads | Quick View button under each product |
| 2 | Click Quick View | Spinner, then image/name/price/description |
| 3 | Configurable: pick Color then Size | Unavailable options disabled; price/image update |
| 4 | Add without options | "Please select all required product options." |
| 5 | Add with options, qty 2 | Success message; **no page reload**; cart counter +2 |
| 6 | Click **Continue shopping** | Modal closes; mini cart shows the item |
| 7 | Press **Esc** / click backdrop / click X | Modal closes, focus returns to the button |
| 8 | Block `/graphql` (DevTools "Block request URL") and click Quick View | Error message with **Try again** |
| 9 | Unblock and click **Try again** | Product loads |
| 10 | Mobile (375px width, DevTools device mode) | Bottom sheet, buttons full width, no horizontal scroll |
| 11 | Simple product | Qty + Add to Cart works |
| 12 | Out-of-stock product | "Out of stock", Add disabled |
| 13 | Bundle/grouped product | "View Details" link |
| 14 | Admin: Enable Quick View = No, flush cache | Buttons gone |
| 15 | Logged-in and guest customers | Add to cart works for both |

---

## 10. Support information

- Module: `Revest_QuickView` (vendor **Revest**)
- Logs to attach to a support request: `var/log/exception.log`, the failing request/response from the browser Network tab, Magento version and theme name.
