# Revest_DeliveryInstructions - Postman Collection Guide

Collection file: `Revest_DeliveryInstructions - GraphQL Tests.postman_collection.json`

This collection tests the GraphQL part of Assignment 2 for both guest and logged-in customers:

- the custom mutation `setDeliveryInstructions`, which saves the note on the cart
- the field `delivery_instructions`, returned by `guestOrder` and `customer { orders }`
- the validation rules (250 character limit, cart ownership, authentication)

Every request has automatic Postman tests (HTTP 200, no GraphQL errors, and checks on the returned values). Tested on Magento 2.4.7.

---

## 1. Before you start

1. Install the module and flush the cache (`bin/magento setup:upgrade && bin/magento cache:flush`). The GraphQL schema is cached, so skipping this gives "unknown field" errors.
2. Make sure `flatrate` shipping and `checkmo` (Check / Money order) payment are enabled. The flows use both.
3. Import the collection into Postman: **Import > select the .json file**.
4. Open the collection, then the **Variables** tab, and set these values:

| Variable | What to set |
|---|---|
| `base_url` | Store URL, e.g. `http://magento247.loc` |
| `sku` | SKU of an in-stock **simple** product (e.g. `24-MB01`) |
| `postcode` | Postcode used in the test address (default `12345`) |
| `guest_email` | Any email for the guest order (default `guest.test@example.com`) |
| `customer_email` / `customer_password` | A real customer account in your store |
| `delivery_text` | The note to save (default: "Please call me before delivery. Leave the package at the back door.") |
| `text_251` | Already filled with 251 characters, used for the length test. Leave as is. |
| `guest_quote_numeric_id` | Numeric `quote.entity_id` of an existing **guest** cart (default `22`). Used by negative test G.N2. |
| `other_customer_quote_id` | Numeric `quote.entity_id` of a cart that belongs to a **different** customer (default `1`). Used by negative test C.N2. |

The variables `guest_cart_id`, `customer_cart_id`, `customer_token`, `guest_order_number` and `customer_order_number` start empty and are filled in automatically by the test scripts. Do not set them by hand.

**Do not commit a real password.** Keep `customer_password` as the placeholder in the repo and type the real value only in your local Postman.

---

## 2. How to run

Use the **Collection Runner** and run the folders **in order, top to bottom**. Requests depend on values saved by earlier requests (cart id, token, order number), so running them out of order will fail.

Recommended order: Folder 1, then 2, then 3, then 4.

Check the SQL below after running to confirm the data reached the database:

```sql
SELECT increment_id, delivery_instructions FROM sales_order ORDER BY entity_id DESC LIMIT 5;
```

---

## 3. Folder 1 - Guest: full flow

Builds a guest cart, saves the note, places the order and reads it back.

| Request | What it does | Key checks |
|---|---|---|
| G1. Create empty guest cart | `createEmptyCart` | Returns a masked cart ID; saved as `guest_cart_id` |
| G2. Add product to cart | `addSimpleProductsToCart` with `{{sku}}` | `total_quantity` above 0 |
| G3. Set guest email | `setGuestEmailOnCart` | No errors |
| G4. Set shipping address | `setShippingAddressesOnCart` (Hartford, CT, US) | No errors |
| G5. Set billing address | `setBillingAddressOnCart` | No errors |
| G6. Set shipping method | `setShippingMethodsOnCart` (flatrate) | No errors |
| **G7. setDeliveryInstructions (valid)** | The custom mutation with `{{delivery_text}}` | `success = true`, text echoed back unchanged |
| G8. Set payment method | `setPaymentMethodOnCart` (checkmo) | No errors |
| G9. Place order | `placeOrder` | Order number returned; saved as `guest_order_number` |
| **G.Q1 guestOrder** | `guestOrder(number, email, postcode)` | `delivery_instructions` equals the text that was saved |

Mutation used in G7:

```graphql
mutation SetDI($input: SetDeliveryInstructionsInput!) {
  setDeliveryInstructions(input: $input) { success cart_id delivery_instructions }
}
```

Variables:

```json
{ "input": { "cart_id": "{{guest_cart_id}}", "delivery_instructions": "{{delivery_text}}" } }
```

---

## 4. Folder 2 - Guest: negative tests

Each of these must return a GraphQL error.

| Request | Input | Expected |
|---|---|---|
| G.N1 More than 250 characters | `text_251` | Error that mentions `250` |
| G.N2 Numeric ID on a guest cart | `guest_quote_numeric_id` | Rejected. Guest carts must use the masked ID. |
| G.N3 Invalid masked ID | `NOT_A_REAL_MASKED_ID` | Rejected (cart not found) |
| G.N4 Empty cart_id | empty string | Error that mentions `cart ID` |

---

## 5. Folder 3 - Customer: full flow

Same flow as the guest folder, but authenticated with a customer token.

| Request | What it does | Key checks |
|---|---|---|
| C1. Generate customer token | `generateCustomerToken` | Token saved as `customer_token` |
| C2. Get customer cart id | `customerCart { id }` (Bearer token) | Saved as `customer_cart_id` |
| C3 - C6 | Add product, shipping address, billing address, shipping method | No errors |
| **C7. setDeliveryInstructions (valid)** | Custom mutation with the Bearer token | `success = true`, text echoed back |
| C8. Set payment method | checkmo | No errors |
| C9. Place order | `placeOrder` | Order number saved as `customer_order_number` |
| **C.Q1 customer.orders** | `customer { orders { items { number delivery_instructions } } }` | The placed order is in the list and `delivery_instructions` matches |
| C.Q2 orders without token | Same query, no Authorization header | Unauthorized error |

All customer requests send the header `Authorization: Bearer {{customer_token}}`.

---

## 6. Folder 4 - Customer: negative tests

| Request | Input | Expected |
|---|---|---|
| C.N1 More than 250 characters | `text_251` with token | Error that mentions `250` |
| C.N2 Another customer's cart | `other_customer_quote_id` with token | Rejected. The cart must belong to the token user. |
| C.N3 No token on a customer cart | `customer_cart_id`, no Authorization header | Rejected (authentication required) |

---

## 7. Rules covered (summary)

| Rule | Tested by |
|---|---|
| Maximum 250 characters | G.N1, C.N1 |
| Guest carts need the masked ID | G.N2, G.N3, G.N4 |
| Customer carts must belong to the token user | C.N2, C.N3 |
| Value is saved and returned after placing the order | G.Q1, C.Q1 |
| Orders query needs authentication | C.Q2 |

---

## 8. Troubleshooting

| Problem | What to check |
|---|---|
| `Cannot query field "setDeliveryInstructions"` | Run `bin/magento cache:flush` and `setup:upgrade`; the GraphQL schema is cached. |
| G2 / C3 fails with "product not found" or out of stock | Set `sku` to an in-stock simple product. |
| G6 / C6 fails | Enable the Flat Rate shipping method for your address, or change `carrier_code` and `method_code`. |
| G8 / C8 fails | Enable Check / Money order payment. |
| G.Q1 returns "no such entity" | Check `guest_email` and `postcode` match the order, and that G9 ran successfully. |
| C1 fails with "account sign-in was incorrect" | Fix `customer_email` / `customer_password`. |
| Later requests fail with an empty cart id | An earlier request failed. Re-run the folder from the first request. |
| G.N2 or C.N2 do not fail as expected | The IDs in `guest_quote_numeric_id` / `other_customer_quote_id` must be real quote IDs (see `quote.entity_id`), and the second must belong to another customer. |
