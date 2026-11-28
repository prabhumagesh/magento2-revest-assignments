# Revest_DeliveryInstructions - Postman Guide (GraphQL flows)

Collection file: `Revest_DeliveryInstructions-All_Graphql_details_postman_collection.json`
Collection name in Postman: **Revest_DeliveryInstructions - GraphQL Tests**

This collection tests the GraphQL part of Assignment 2 end to end, for a guest and for a logged-in customer. It does the following:

- builds a cart step by step through Magento's standard GraphQL mutations
- saves the delivery note with the custom mutation `setDeliveryInstructions`
- places the order
- reads the note back from the order (guest flow)

Every request has automatic Postman tests (HTTP 200, no GraphQL errors, and checks on the returned values). Tested on Magento 2.4.7.

---

## 1. Before you start

1. Install the module, then run `bin/magento setup:upgrade` and `bin/magento cache:flush`. The GraphQL schema is cached, so skipping this gives "Cannot query field" errors.
2. Enable the **Flat Rate** shipping method and **Check / Money order** payment. The flows use both.
3. Import the collection: Postman > **Import** > select the .json file.
4. Open the collection > **Variables** tab and set the values in the table below.

| Variable | What to set |
|---|---|
| `base_url` | Store URL, e.g. `http://magento247.loc` |
| `sku` | SKU of an in-stock **simple** product (replace `REPLACE_WITH_A_SIMPLE_PRODUCT_SKU`) |
| `postcode` | Postcode used in the test address and in `guestOrder` (default `12345`) |
| `guest_email` | Email for the guest order (default `guest.test@example.com`) |
| `customer_email` | Email of a real customer account in your store |
| `customer_password` | Password of that account |
| `delivery_text` | The note to save (default: "Please call me before delivery. Leave the package at the back door.") |
| `text_251`, `guest_quote_numeric_id`, `other_customer_quote_id` | Present in the collection, but not used by any request in this version |

These variables start empty and are filled in automatically by the test scripts. **Do not set them by hand:**
`guest_cart_id`, `customer_cart_id`, `customer_token`, `guest_order_number`, `customer_order_number`.

**Do not commit a real password.** Keep `customer_password` as `REPLACE_PASSWORD` in the repository and type the real value only in your local Postman.

---

## 2. How to run

Use the **Collection Runner** and run the folders **in order, top to bottom**: Folder 1, then Folder 2. Requests depend on values saved by earlier requests (cart ID, token, order number), so they fail if run out of order or on their own.

All requests are `POST {{base_url}}/graphql` with the header `Content-Type: application/json`. The customer requests (C2 onwards) also send `Authorization: Bearer {{customer_token}}`.

---

## 3. Folder 1 - Guest: full flow

Creates a guest cart, saves the note, places the order and reads it back with `guestOrder`.

| Request | What it does | Key checks / saves |
|---|---|---|
| G1. Create empty guest cart | `createEmptyCart` | Returns a masked cart ID. **Saves** `guest_cart_id`. |
| G2. Add product to cart | `addSimpleProductsToCart` with `{{sku}}`, quantity 1 | `total_quantity` above 0 |
| G3. Set guest email | `setGuestEmailOnCart` with `{{guest_email}}` | No errors |
| G4. Set shipping address | `setShippingAddressesOnCart` (Test User, 123 Test St, Hartford, CT, US) | No errors |
| G5. Set billing address | `setBillingAddressOnCart` (same address) | No errors |
| G6. Set shipping method | `setShippingMethodsOnCart` (`flatrate` / `flatrate`) | No errors |
| **G7. setDeliveryInstructions (valid)** | The custom mutation with `{{delivery_text}}` | `success = true`; text echoed back unchanged |
| G8. Set payment method | `setPaymentMethodOnCart` (`checkmo`) | No errors |
| G9. Place order | `placeOrder` | Order number returned. **Saves** `guest_order_number`. |
| **G.Q1 guestOrder** | `guestOrder(number, email, postcode)` | Order number matches; `delivery_instructions` equals the saved text |

The custom mutation used in G7:

```graphql
mutation SetDI($input: SetDeliveryInstructionsInput!) {
  setDeliveryInstructions(input: $input) {
    success
    cart_id
    delivery_instructions
  }
}
```

Variables:

```json
{
  "input": {
    "cart_id": "{{guest_cart_id}}",
    "delivery_instructions": "{{delivery_text}}"
  }
}
```

The read-back query in G.Q1:

```graphql
query {
  guestOrder(input: { number: "{{guest_order_number}}", email: "{{guest_email}}", postcode: "{{postcode}}" }) {
    number
    delivery_instructions
  }
}
```

Example response (from a real run):

```json
{
  "data": {
    "guestOrder": {
      "number": "000000005",
      "delivery_instructions": "Please call me before delivery. Leave the package at the back door."
    }
  }
}
```

---

## 4. Folder 2 - Customer: full flow

Same steps as the guest folder, but authenticated with a customer token and using the customer's own cart.

| Request | What it does | Key checks / saves |
|---|---|---|
| C1. Generate customer token | `generateCustomerToken(email, password)` | **Saves** `customer_token` |
| C2. Get customer cart id | `customerCart { id }` | **Saves** `customer_cart_id` |
| C3. Add product to cart | `addSimpleProductsToCart` | `total_quantity` above 0 |
| C4. Set shipping address | `setShippingAddressesOnCart` | No errors |
| C5. Set billing address | `setBillingAddressOnCart` | No errors |
| C6. Set shipping method | `setShippingMethodsOnCart` (`flatrate`) | No errors |
| **C7. setDeliveryInstructions (valid)** | The custom mutation with `{{customer_cart_id}}` | `success = true`; text echoed back |
| C8. Set payment method | `setPaymentMethodOnCart` (`checkmo`) | No errors |
| C9. Place order | `placeOrder` | Order number returned. **Saves** `customer_order_number`. |

**Reading the customer order back:** this version of the collection stops at C9. To check the note on the customer order, run this manually with the Bearer token:

```graphql
query {
  customer {
    orders {
      items { number delivery_instructions }
    }
  }
}
```

This returns only orders placed by the token's customer. Guest orders never appear here; use `guestOrder` for those.

---

## 5. What is covered

| Requirement | Covered by |
|---|---|
| Custom mutation sets the note on a guest cart | G7 |
| Custom mutation sets the note on a customer cart | C7 |
| Note is saved to the order and returned for guests | G9 + G.Q1 |
| Note is returned in the order query for customers | Manual query above (not in the collection) |
| 250-character limit, cart ownership, authentication rules | **Not in this collection.** They are in `Revest_DeliveryInstructions - GraphQL Tests.postman_collection.json` (folders for negative tests), described in `POSTMAN_GUIDE.md` |

---

## 6. Troubleshooting

| Problem | What to check |
|---|---|
| `Cannot query field "setDeliveryInstructions"` | Run `bin/magento cache:flush` and `setup:upgrade`. |
| G2 / C3 fails (product not found or out of stock) | Set `sku` to an in-stock simple product. |
| G6 / C6 fails | Enable Flat Rate for the test address, or change `carrier_code` / `method_code`. |
| G8 / C8 fails | Enable Check / Money order payment. |
| G.Q1 returns "no such entity" | `guest_email` and `postcode` must match the order; confirm G9 succeeded. |
| C1 fails (sign-in incorrect) | Fix `customer_email` and `customer_password`. |
| A later request fails with an empty cart ID | An earlier request failed. Re-run the folder from its first request. |
| Customer order missing from `customer.orders` | The order was placed by a different customer or as a guest. Check `customer_id` in `sales_order`. |

Verify in the database after a run:

```sql
SELECT increment_id, customer_id, customer_is_guest, delivery_instructions
FROM sales_order ORDER BY entity_id DESC LIMIT 5;
```
