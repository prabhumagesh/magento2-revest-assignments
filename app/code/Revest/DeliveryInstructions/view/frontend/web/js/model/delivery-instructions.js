define(['ko'], function (ko) {
    'use strict';

    // Shared state between the checkout component and the shipping-save payload mixin.
    return {
        value: ko.observable('')
    };
});
