define([
    'uiComponent',
    'ko',
    'mage/url',
    'mage/translate',
    'Revest_DeliveryInstructions/js/model/delivery-instructions'
], function (Component, ko, urlBuilder, $t, state) {
    'use strict';

    var MAX = 250;

    return Component.extend({
        defaults: {
            template: 'Revest_DeliveryInstructions/delivery-instructions',
            maxLength: MAX
        },

        initialize: function () {
            var quoteData = (window.checkoutConfig && window.checkoutConfig.quoteData) || {},
                timer = null;

            this._super();

            this.value = state.value;
            this.placeholder = $t('Enter delivery instructions (maximum 250 characters)');
            this.counter = ko.pureComputed(function () {
                return (this.value() || '').length;
            }, this);

            // Prefill with what is already stored on the quote.
            if (quoteData.delivery_instructions) {
                this.value(String(quoteData.delivery_instructions).substring(0, MAX));
            }

            // Best-effort early save through the GraphQL mutation.
            // The value is also sent with the shipping-information request (see payload-extender-mixin),
            // so it is persisted even if this call fails.
            this.value.subscribe(function (text) {
                clearTimeout(timer);
                timer = setTimeout(function () {
                    this.saveViaGraphQl(text);
                }.bind(this), 700);
            }, this);

            return this;
        },

        saveViaGraphQl: function (text) {
            var quoteData = (window.checkoutConfig && window.checkoutConfig.quoteData) || {},
                cartId = quoteData.entity_id;

            text = text || '';
            if (!cartId || text.length > MAX) {
                return;
            }

            fetch(urlBuilder.build('graphql'), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    query: 'mutation SetDI($input: SetDeliveryInstructionsInput!) {' +
                        ' setDeliveryInstructions(input: $input) { success cart_id delivery_instructions } }',
                    variables: {input: {cart_id: String(cartId), delivery_instructions: text}}
                })
            }).then(function (response) {
                return response.json();
            }).then(function (result) {
                if (result.errors && result.errors.length) {
                    console.warn('[Delivery Instructions] GraphQL:', result.errors[0].message);
                }
            }).catch(function (error) {
                console.warn('[Delivery Instructions] Request failed:', error);
            });
        }
    });
});
