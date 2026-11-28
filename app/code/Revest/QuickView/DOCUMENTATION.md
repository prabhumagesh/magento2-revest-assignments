# Revest Quick View for Magento 2 - Module Documentation

| | |
|---|---|
| **Module name** | `Revest_QuickView` |
| **Vendor** | Revest |
| **Package** | `revest/module-quick-view` |
| **Version** | 1.0.1 |
| **Platform** | Magento Open Source / Adobe Commerce 2.4.4+ (tested theme: Luma) |
| **PHP** | 8.1, 8.2, 8.3 |
| **Area** | Frontend (storefront) + Admin configuration |

---

## 1. Overview

Revest Quick View adds a **Quick View** button to every product card on the **Product Listing Page (PLP)**. Clicking it opens a responsive modal window where the customer can see the product image, name, price and short description, choose options, and add the product to the cart **without leaving the page and without a page reload**. The mini cart updates automatically.

### 1.1 Scope

| Page | Supported |
|---|---|
| Category listing page (PLP) | Yes |
| Search results listing page | Yes (can be disabled, see 8.3) |
| Product detail page (PDP) | No - not required, Magento already provides full add-to-cart there |
| Home page widgets, related/upsell blocks, wishlist, compare | No |

### 1.2 Requirements coverage

| Requirement | Delivered |
|---|---|
| Quick View button on the category product listing | Yes - on every product card |
| Responsive modal with image, name, price, short description, Add to Cart | Yes |
| Add to cart with AJAX, no page reload | Yes - `revest_quickview/cart/add` |
| Mini cart updates | Yes - customer-data `cart` section reload |
| Data loaded with GraphQL or REST | Yes - Magento GraphQL `products` query |
| Knockout or vanilla JS component | Yes - vanilla JS (`quick-view.js`) |
| Loading state | Yes - spinner |
| Error message | Yes - error text with Try again button |
| Works on mobile | Yes - bottom-sheet layout, touch-size buttons |
| Close with Esc key | Yes - also backdrop and X; focus trap |

---

## 2. Features

- **Quick View button** on each product card of the category page.
- **Responsive modal** - two-column layout on desktop, bottom sheet on mobile.
- Shows **image, name, price (special price aware) and short description**. If a product has no short description, the full description is shown, trimmed to about 250 characters.
- **Product data via Magento GraphQL** (`/graphql`) - no custom product endpoint.
- **AJAX Add to Cart** - no page reload; form-key protected.
- **Mini cart / cart counter refresh** using Magento customer-data sections.
- **Product types**
  - Simple and virtual: quantity + Add to Cart.
  - Configurable: option dropdowns (e.g. Color, Size), unavailable combinations are disabled, price and image update to the selected variant.
  - Bundle, grouped, downloadable and products with required custom options: the modal shows a **View Details** link to the product page instead of Add to Cart.
- **Loading state** (spinner) and **error state** (message + Try again button).
- **Out-of-stock** message.
- **Accessibility**: close with the **Esc** key, backdrop click or X button; focus is trapped inside the modal and returned to the Quick View button on close; ARIA dialog roles.
- **Admin switch** to enable or disable the module per store view.
- Page behind the modal does not scroll while it is open.

---

## 3. Requirements

- Magento 2.4.4 or later with PHP 8.1+.
- GraphQL available at `<base-url>/graphql` (enabled by default).
- Modules: `Magento_Catalog`, `Magento_CatalogGraphQl`, `Magento_ConfigurableProduct`, `Magento_Checkout`, `Magento_Customer`.
- Luma (or Luma-based) theme whose product list template calls `$block->getProductDetailsHtml($_product)`.

---

## 4. Installation

### 4.1 Manual (app/code)

1. Copy the module folder to:

   ```
   <magento-root>/app/code/Revest/QuickView
   ```

2. Run from the Magento root:

   ```bash
   php bin/magento module:enable Revest_QuickView
   php bin/magento setup:upgrade
   php bin/magento setup:di:compile
   php bin/magento setup:static-content:deploy -f
   php bin/magento cache:flush
   ```

   In developer mode `setup:di:compile` is optional.

3. Open any category page and confirm the **Quick View** button appears under each product.

### 4.2 Uninstall

```bash
php bin/magento module:disable Revest_QuickView
rm -rf app/code/Revest/QuickView
php bin/magento setup:upgrade
php bin/magento cache:flush
```

The module creates **no database tables or columns**. Only the admin setting value (`revest_quickview/general/enabled`) may remain in `core_config_data`; it is harmless.

---

## 5. Configuration

**Stores > Configuration > Revest > Quick View > General**

| Setting | Default | Description |
|---|---|---|
| Enable Quick View | Yes | Shows or hides the button and loads the modal script. Configurable per website and store view. |

After changing the setting, flush the cache (`System > Cache Management`).

---

## 6. How it works

### 6.1 Flow

1. **Button rendering** - `ProductListPlugin` appends the button to `ListProduct::getProductDetailsHtml()`. The button stores the product SKU, ID and URL as `data-` attributes.
2. **Initialisation** - the layout adds `init.phtml` on category and search pages. It passes configuration (GraphQL URL, store code, add-to-cart URL, cart URL, price format) to the JS component through `QuickViewConfig` (ViewModel).
3. **Open modal** - a click on the button opens the modal and shows the loading spinner.
4. **Load data** - the JS sends a GraphQL `products` query for the SKU. On success the modal is filled; on failure an error message and a Try again button are shown.
5. **Add to cart** - the JS posts `form_key`, `product_id`, `qty` and (for configurable products) `super_attribute[...]` to `revest_quickview/cart/add`. The controller validates the form key and adds the item to the session cart.
6. **Mini cart update** - the `cart` customer-data section is invalidated (`sections.xml`) and reloaded by the JS, so the mini cart and counter update without a page reload.

### 6.2 GraphQL query (summary)

The query requests: `__typename`, `uid`, `id`, `sku`, `name`, `stock_status`, `short_description`, `description`, `image`, `price_range` (regular and final price, min and max), required custom options and - for configurable products - `configurable_options` and `variants` (attributes, stock status, image, price).

### 6.3 Endpoint

```
POST /revest_quickview/cart/add
Body (x-www-form-urlencoded):
  form_key=<form key>
  product_id=<id>
  qty=<number >= 1>
  super_attribute[<attribute_id>]=<option_id>     (configurable products only)

Response (JSON):
  { "success": true,  "message": "You added the product to your shopping cart." }
  { "success": false, "message": "<reason>" }       HTTP 400 / 500
```

### 6.4 Testing the GraphQL call in Postman

The files in the `docs/` folder let you test the exact request the modal sends:

| File | Purpose |
|---|---|
| `docs/Revest_QuickView.postman_collection.json` | Postman collection (import via **Import > File**) |
| `docs/quickview.graphql` | The GraphQL query as plain text |
| `docs/quickview.variables.json` | Example variables |

**Manual setup (without the collection)**

- Method: `POST`
- URL: `http://<your-store-domain>/graphql`
- Headers: `Content-Type: application/json` and `Store: default` (use your store view code)
- Body: choose **GraphQL**, paste the query below, and set the variables to `{ "sku": "WJ12" }`

```graphql
query RevestQuickView($sku: String!) {
  products(filter: { sku: { eq: $sku } }) {
    items {
      __typename
      uid
      id
      sku
      name
      stock_status
      short_description { html }
      description { html }
      image { url label }
      price_range {
        minimum_price {
          regular_price { value currency }
          final_price { value currency }
        }
        maximum_price {
          final_price { value currency }
        }
      }
      ... on CustomizableProductInterface {
        options { required }
      }
      ... on ConfigurableProduct {
        configurable_options {
          attribute_id
          attribute_code
          label
          values { value_index label }
        }
        variants {
          attributes { code value_index }
          product {
            sku
            stock_status
            image { url label }
            price_range {
              minimum_price {
                regular_price { value currency }
                final_price { value currency }
              }
            }
          }
        }
      }
    }
  }
}
```

**Collection variables** - `base_url` (e.g. `http://magento247.loc`), `store_code`, `sku` (configurable product), `simple_sku`, `qty`, `form_key`.

**Requests in the collection**

0. *Check GraphQL is enabled* - `storeConfig` sanity check.
1. *Quick View - configurable product* - runs the query; its test script saves `product_id` and the first option values.
2. *Quick View - simple product*.
3. *Open a category page* (optional) - gets a session cookie.
4. *Add to Cart* - posts to `/revest_quickview/cart/add`. The `form_key` value in the body must equal the `form_key` cookie (the collection sets both from the same variable). For simple products, disable the two `super_attribute` rows.

Expected add-to-cart response: `{"success":true,"message":"You added the product to your shopping cart."}`

Notes: GraphQL returns only products visible in the catalog for the selected store view. The add-to-cart request is session based, so use the same Postman cookie jar for all requests; the mini cart itself is refreshed in the browser by Magento customer-data and is not part of the Postman response.

---

## 7. File structure

```
app/code/Revest/QuickView/
├── registration.php
├── composer.json
├── README.md
├── DOCUMENTATION.md
├── Controller/Cart/Add.php                 AJAX add-to-cart controller
├── Model/Config.php                        Reads the admin setting
├── Plugin/Catalog/ProductListPlugin.php    Adds the Quick View button
├── ViewModel/QuickViewConfig.php           JS configuration provider
├── docs/
│   ├── USER_GUIDE.md                       Shopper + admin guide
│   ├── DEVELOPER_GUIDE.md                  Installation + technical guide
│   ├── Revest_QuickView.postman_collection.json
│   ├── quickview.graphql
│   └── quickview.variables.json
├── etc/
│   ├── module.xml
│   ├── config.xml                          Default: enabled
│   ├── acl.xml
│   ├── adminhtml/system.xml                Admin configuration
│   └── frontend/
│       ├── di.xml                          Registers the plugin
│       ├── routes.xml                      Route revest_quickview
│       └── sections.xml                    Refreshes the cart section
└── view/frontend/
    ├── layout/catalog_category_view.xml    Category page layout
    ├── layout/catalogsearch_result_index.xml  Search results layout
    ├── requirejs-config.js
    ├── templates/init.phtml                Initialises the JS component
    └── web/
        ├── css/quick-view.css
        └── js/quick-view.js                Modal component (vanilla JS)
```

---

## 8. Customisation

### 8.1 Styling
Edit `view/frontend/web/css/quick-view.css`, or override it in your theme at
`app/design/frontend/<Vendor>/<theme>/Revest_QuickView/web/css/quick-view.css`.

### 8.2 Button not showing
If the theme's `list.phtml` does not call `getProductDetailsHtml`, add inside the product item:

```php
<?= /* @noEscape */ $block->getProductDetailsHtml($_product) ?>
```

### 8.3 Category pages only
To disable the button on search results, delete
`view/frontend/layout/catalogsearch_result_index.xml` and flush the cache.

### 8.4 Show more fields
Add the field to the GraphQL query in `quick-view.js` (constant `QUERY`) and render it in `renderProduct()`.

---

## 9. Testing checklist

| # | Test | Expected result |
|---|---|---|
| 1 | Open a category page | Quick View button under each product |
| 2 | Click Quick View | Modal opens with a loading spinner, then product details |
| 3 | Check content | Image, name, price, short description (or trimmed description) shown |
| 4 | Configurable product: choose Color and Size | Price and image update; unavailable options disabled |
| 5 | Click Add to Cart without choosing options | Message: "Please select all required product options." |
| 6 | Choose options, set quantity, click Add to Cart | Success message with View cart link; **no page reload** |
| 7 | Check the mini cart | Counter and items updated |
| 8 | Press **Esc** | Modal closes; focus returns to the button |
| 9 | Click the backdrop or X | Modal closes |
| 10 | Simulate an error (wrong SKU or GraphQL blocked) | Error message with Try again button |
| 11 | Open on a phone or at 375px width | Bottom-sheet layout, no horizontal scroll, buttons full width |
| 12 | Simple product | Quantity + Add to Cart works |
| 13 | Out-of-stock product | "Out of stock" message, Add to Cart disabled |
| 14 | Bundle/grouped product | "View Details" link shown |
| 15 | Disable the module in admin and flush cache | Buttons disappear |

---

## 10. Troubleshooting

| Problem | Cause / solution |
|---|---|
| No Quick View button | Cache not flushed; module not enabled; theme template does not call `getProductDetailsHtml` (see 8.2); setting disabled in admin. |
| Modal shows "Unable to load product." | GraphQL not reachable. Open `<base-url>/graphql` in a browser; check web server/WAF/Varnish rules that may block POST requests to `/graphql`. |
| "This product is currently unavailable." | The product is disabled, not visible in the catalog, or not assigned to the current website. |
| "Your session has expired. Please refresh the page." | Form key missing or invalid; refresh the page. Check that cookies are enabled. |
| Mini cart does not update | Flush the cache and static content; confirm `etc/frontend/sections.xml` is present; check the browser console for JavaScript errors. |
| Wrong currency format | The price format comes from the store view's locale and currency configuration. |
| Styles missing | Run `setup:static-content:deploy -f` and flush the cache. |

Errors from the add-to-cart controller are logged in `var/log/exception.log` and `var/log/system.log`.

---

## 11. Security

- Add-to-cart requests are protected by Magento's **form key** validation.
- All values inserted into the page are escaped or set with `textContent`; product descriptions are converted to plain text before display.
- Product data is fetched through Magento's own GraphQL layer, so visibility, website assignment and customer-group pricing rules are respected.
- Quantity and option values are cast to numbers on the server, and Magento's cart validation (stock, quantity limits) is applied.

---

## 12. Known limitations

- Option **swatches** are shown as dropdowns.
- Bundle, grouped, downloadable products and products with required custom options use the "View Details" link.
- The modal shows one product image (the main or selected variant image), not the full gallery.
- Quick View is available on listing pages only (category and optionally search).

---

## 13. Changelog

### 1.0.1
- Mobile: close button stays visible while the modal content scrolls.
- Description fallback when a product has no short description.
- "Continue shopping" button after a successful add to cart.
- User guide, developer guide and Postman collection added.

### 1.0.0
- Quick View button on category and search listing pages.
- Responsive modal with GraphQL data loading.
- AJAX add to cart for simple, virtual and configurable products with mini cart refresh.
- Loading and error states, Esc/backdrop/X close, focus handling.
- Admin enable/disable setting.
