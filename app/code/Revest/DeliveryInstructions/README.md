# Revest_DeliveryInstructions
Magento 2.4.7 - Delivery Instructions (max 250 chars) on checkout shipping step.

## Install
Copy to `app/code/Revest/DeliveryInstructions` (so that `registration.php` is at
`app/code/Revest/DeliveryInstructions/registration.php`), then:

    bin/magento module:enable Revest_DeliveryInstructions
    bin/magento setup:upgrade
    bin/magento setup:di:compile            # production mode only
    bin/magento setup:static-content:deploy -f   # production mode only
    bin/magento cache:flush

## Flow
1. Textarea shown in the shipping step (below the address, for guests and customers).
2. Value is saved to `quote.delivery_instructions` (a) by the `setDeliveryInstructions` GraphQL mutation
   as the customer types and (b) with the shipping-information request when "Next" is clicked.
3. Observer `sales_model_service_quote_submit_before` copies it to `sales_order.delivery_instructions`.
4. Shown in admin order view, in `CustomerOrder.delivery_instructions` GraphQL and in the order confirmation email.

## Mutation
    mutation {
      setDeliveryInstructions(input: {cart_id: "<masked cart id for guest / quote id for customer>",
                                      delivery_instructions: "Please call before delivery."}) {
        success cart_id delivery_instructions
      }
    }

## Order query
    { customer { orders { items { number delivery_instructions } } } }
    { guestOrder(input:{number:"...",email:"...",postcode:"..."}) { number delivery_instructions } }

## Email
`etc/config.xml` makes the module's order templates the default for New Order / New Order for Guest.
If your store already saved a different template in Stores > Configuration > Sales > Sales Emails > Order,
select "New Order (with Delivery Instructions)" there, or add this block to your own template:

    {{depend order.delivery_instructions}}<p><strong>{{trans "Delivery Instructions:"}}</strong> {{var order.delivery_instructions|escape}}</p>{{/depend}}

## Verify
    SELECT entity_id, is_active, delivery_instructions FROM quote ORDER BY entity_id DESC LIMIT 10;
    SELECT entity_id, increment_id, delivery_instructions FROM sales_order ORDER BY entity_id DESC LIMIT 10;
