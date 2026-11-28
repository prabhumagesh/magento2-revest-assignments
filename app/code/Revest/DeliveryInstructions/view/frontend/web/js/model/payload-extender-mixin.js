define([
    'mage/utils/wrapper',
    'Revest_DeliveryInstructions/js/model/delivery-instructions'
], function (wrapper, state) {
    'use strict';

    return function (payloadExtender) {
        return wrapper.wrap(payloadExtender, function (original, payload) {
            payload = original(payload);
            payload.addressInformation = payload.addressInformation || {};
            payload.addressInformation['extension_attributes'] =
                payload.addressInformation['extension_attributes'] || {};
            payload.addressInformation['extension_attributes']['delivery_instructions'] =
                (state.value() || '').substring(0, 250);

            return payload;
        });
    };
});
