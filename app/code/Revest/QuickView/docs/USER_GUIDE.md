# Revest Quick View - User Guide

For **shoppers** (Part A) and **store administrators** (Part B).

---

## Part A - For shoppers

### What is Quick View?
Quick View lets you look at a product and add it to your cart straight from a category page, without opening the product page. You stay where you are, and your shopping cart updates instantly.

### How to use it

1. Open any category page (for example *Women > Tops > Jackets*).
2. Under a product you will see a **Quick View** button. Click or tap it.
3. A window opens. A spinner shows for a moment while the product loads.
4. You will see the product **image, name, price and description**.
5. If the product has options (for example **Color** and **Size**), choose them.
   - Options that are not available in combination with your other choices are greyed out.
   - The price and picture change to match the option you choose.
6. Set the **Qty** (quantity).
7. Click **Add to Cart**.
8. A green message confirms **"You added the product to your shopping cart."** The cart icon in the header updates without the page reloading.
9. Choose one of:
   - **View cart** - go to your shopping cart.
   - **Continue shopping** - close the window and keep browsing.

### Closing the window
- Press **Esc** on your keyboard.
- Click the **X** in the top-right corner.
- Click the dark area outside the window.
- On a phone, tap the **X** or the dark area above the window.

### On a phone or tablet
The window slides up from the bottom of the screen and fits your screen width. Buttons are large enough to tap easily, and the page behind does not scroll while the window is open.

### Messages you may see

| Message | What it means | What to do |
|---|---|---|
| Loading product... | The product details are being fetched. | Wait a moment. |
| Unable to load product. / Something went wrong. | A temporary problem loading the product. | Click **Try again**, or refresh the page. |
| This product is currently unavailable. | The product is not available in this store. | Choose another product. |
| Please select all required product options. | You did not choose every option (Color, Size...). | Choose each option, then click Add to Cart again. |
| Please enter a valid quantity. | The quantity is empty or less than 1. | Enter 1 or more. |
| Out of stock | The product (or every option) is sold out. | Choose another product or option. |
| Your session has expired. Please refresh the page. | Your browser session timed out. | Refresh the page and try again. |
| The requested qty is not available (or similar) | Not enough stock for that quantity. | Lower the quantity. |
| **View Details** button instead of Add to Cart | The product needs choices that Quick View cannot show (for example bundle or grouped products). | Click **View Details** to open the product page. |

---

## Part B - For store administrators

### Turn Quick View on or off

1. In the Admin panel go to **Stores > Configuration > Revest > Quick View**.
2. Under **General**, set **Enable Quick View** to **Yes** or **No**.
3. Choose the scope (Default Config, Website or Store View) at the top-left if you want the setting for one store only.
4. Click **Save Config**.
5. Go to **System > Cache Management** and click **Flush Magento Cache**.

When disabled, the Quick View buttons disappear and nothing extra is loaded.

### Where does Quick View appear?
On **category listing pages** and **search result pages**.
It is not shown on product pages, the home page or product blocks such as "Related products".

### Which products can be added from Quick View?

| Product type | In Quick View |
|---|---|
| Simple | Quantity + Add to Cart |
| Virtual | Quantity + Add to Cart |
| Configurable (Color, Size...) | Choose options + Quantity + Add to Cart |
| Bundle, Grouped, Downloadable | **View Details** link to the product page |
| Any product with a required custom option | **View Details** link to the product page |

### What the window shows and where it comes from

| Shown in Quick View | Edited in Admin at |
|---|---|
| Name | Catalog > Products > product > Product Name |
| Price / special price | Product Price and Advanced Pricing |
| Image | Images and Videos (the Base image) |
| Description text | **Short Description** (Content section). If empty, the first part of the **Description** is used. |
| Options | Configurations section of a configurable product |
| Stock | Quantity and Stock Status |

**Tip:** Write a short, useful **Short Description** for your products. It is the text customers read in Quick View.

### Frequently asked questions

**The Quick View button does not appear.**
Check that Quick View is enabled (see above), flush the cache, and reload the page. If it still does not appear, your theme may need a small change - ask your developer (see the Developer Guide).

**A product shows "Out of stock" but I have stock.**
Check Stock Status and Quantity for the product (and for each child product of a configurable product), and re-index if you changed them (**System > Index Management**).

**A product opens "View Details" instead of Add to Cart.**
This is expected for bundle, grouped and downloadable products, and for products with required custom options.

**Do customer prices and discounts apply?**
Yes. Prices come from Magento, so special prices and catalog price rules are respected. Cart price rules are applied in the cart as usual.

**Can I change the colours of the window?**
Yes, ask your developer to edit the CSS file (see the Developer Guide).
