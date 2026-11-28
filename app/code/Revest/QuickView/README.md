# Revest_QuickView - Magento 2

Quick View modal for Magento 2.4.4+ (PHP 8.1+) category and search listings.

## Features
- "Quick View" button on every product card (category + search result pages).
- Product data loaded via **Magento GraphQL** (`products(filter: {sku: {eq: ...}})`).
- Vanilla JS modal: image, name, price (special price aware), short description.
- **AJAX Add to Cart** (no page reload) - simple, virtual and configurable products.
- Mini cart refreshes through Magento customer-data (`cart` section invalidated in `sections.xml` + explicit reload).
- Configurable products: option dropdowns, dependent option filtering, price/image update per selected variant.
- Bundle / grouped / downloadable / products with required custom options: modal shows a "View Details" link instead.
- Loading spinner, error message with "Try again", out-of-stock message.
- Close with Esc key, backdrop click or close button; focus trap; focus restored to the button.
- Responsive: two-column dialog on desktop, bottom sheet on mobile.
- Admin toggle: Stores > Configuration > Revest > Quick View > Enable.

## Install
Copy this directory to `app/code/Revest/QuickView`, then from the Magento root:

```bash
php bin/magento module:enable Revest_QuickView
php bin/magento setup:upgrade
php bin/magento setup:di:compile
php bin/magento setup:static-content:deploy -f
php bin/magento cache:flush
```

## How it works
- `Plugin/Catalog/ProductListPlugin` appends the button to `ListProduct::getProductDetailsHtml()`.
  If your theme template does not call it, add inside the product item:
  `<?= /* @noEscape */ $block->getProductDetailsHtml($_product) ?>`
- `ViewModel/QuickViewConfig` passes the GraphQL URL, store code, add-to-cart URL, cart URL and price format to the JS.
- `view/frontend/web/js/quick-view.js` fetches `/graphql`, builds the modal and posts to the add controller.
- `Controller/Cart/Add` validates the form key and adds to the session cart (returns JSON).

## Endpoint
`POST /revest_quickview/cart/add` with `form_key`, `product_id`, `qty`, and for configurables `super_attribute[ATTRIBUTE_ID]=OPTION_ID`.

## Notes
- GraphQL must be reachable at `<base-url>/graphql` (default in Magento 2.4).
- Not covered: swatch rendering, bundle/grouped selections, custom options, per-product gallery.
