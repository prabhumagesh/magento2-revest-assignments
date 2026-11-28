/**
 * Revest_QuickView - vanilla JS quick-view modal.
 *
 * Product data is loaded from Magento's GraphQL API (products query).
 * Add to cart is an AJAX POST to revest_quickview/cart/add (session cart + form key),
 * followed by a customer-data "cart" reload so the mini cart updates without a page reload.
 */
define([
    'jquery',
    'Magento_Customer/js/customer-data',
    'Magento_Catalog/js/price-utils',
    'mage/translate',
    'mage/cookies'
], function ($, customerData, priceUtils, $t) {
    'use strict';

    var SUPPORTED_TYPES = ['SimpleProduct', 'VirtualProduct', 'ConfigurableProduct'];
    var PRICE = 'regular_price { value currency } final_price { value currency }';

    var QUERY =
        'query RevestQuickView($sku: String!) {' +
        '  products(filter: { sku: { eq: $sku } }) {' +
        '    items {' +
        '      __typename uid id sku name stock_status' +
        '      short_description { html }' +
        '      description { html }' +
        '      image { url label }' +
        '      price_range {' +
        '        minimum_price { ' + PRICE + ' }' +
        '        maximum_price { final_price { value currency } }' +
        '      }' +
        '      ... on CustomizableProductInterface { options { required } }' +
        '      ... on ConfigurableProduct {' +
        '        configurable_options { attribute_id attribute_code label values { value_index label } }' +
        '        variants {' +
        '          attributes { code value_index }' +
        '          product {' +
        '            sku stock_status image { url label }' +
        '            price_range { minimum_price { ' + PRICE + ' } }' +
        '          }' +
        '        }' +
        '      }' +
        '    }' +
        '  }' +
        '}';

    var settings = {};
    var modal = null;
    var lastTrigger = null;
    var request = null;      // AbortController for the in-flight GraphQL call
    var requestId = 0;       // guards against out-of-order responses
    var state = null;        // current product / selection
    var initialised = false;

    /* ---------- helpers ---------- */

    function $q(selector) {
        return modal.querySelector(selector);
    }

    function htmlToText(html) {
        var doc;
        if (!html) {
            return '';
        }
        doc = new DOMParser().parseFromString(html, 'text/html');
        return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function truncate(text, max) {
        if (!text || text.length <= max) {
            return text;
        }
        return text.slice(0, max).replace(/\s+\S*$/, '') + '\u2026';
    }

    function decodeUid(uid) {
        try {
            return parseInt(window.atob(uid), 10) || 0;
        } catch (e) {
            return 0;
        }
    }

    function formatPrice(value, currency) {
        if (settings.priceFormat) {
            return priceUtils.formatPrice(value, settings.priceFormat);
        }
        try {
            return new Intl.NumberFormat(document.documentElement.lang || undefined, {
                style: 'currency',
                currency: currency || 'USD'
            }).format(value);
        } catch (e) {
            return String(value);
        }
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) {
            node.className = className;
        }
        if (text !== undefined) {
            node.textContent = text;
        }
        return node;
    }

    /* ---------- modal shell ---------- */

    function createModal() {
        if (modal) {
            return modal;
        }

        modal = document.createElement('div');
        modal.className = 'revest-quickview-modal';
        modal.setAttribute('aria-hidden', 'true');
        modal.innerHTML =
            '<div class="revest-qv-backdrop" data-qv-close></div>' +
            '<section class="revest-qv-dialog" role="dialog" aria-modal="true" aria-labelledby="revest-qv-title">' +
                '<button type="button" class="revest-qv-close" aria-label="' + $t('Close') + '" data-qv-close>&times;</button>' +
                '<div class="revest-qv-content">' +
                    '<div class="revest-qv-loader" role="status" hidden>' +
                        '<span class="revest-qv-spinner" aria-hidden="true"></span>' +
                        '<span>' + $t('Loading product...') + '</span>' +
                    '</div>' +
                    '<div class="revest-qv-error" role="alert" hidden>' +
                        '<p class="revest-qv-error-text"></p>' +
                        '<button type="button" class="action revest-qv-retry">' + $t('Try again') + '</button>' +
                    '</div>' +
                    '<div class="revest-qv-product" hidden>' +
                        '<div class="revest-qv-image-wrap"><img class="revest-qv-image" alt=""></div>' +
                        '<div class="revest-qv-info">' +
                            '<h2 id="revest-qv-title" class="revest-qv-title"></h2>' +
                            '<div class="revest-qv-price"></div>' +
                            '<p class="revest-qv-description"></p>' +
                            '<div class="revest-qv-options"></div>' +
                            '<p class="revest-qv-stock" hidden></p>' +
                            '<label class="revest-qv-qty-label">' + $t('Qty') +
                                '<input class="revest-qv-qty" type="number" inputmode="numeric" min="1" step="1" value="1">' +
                            '</label>' +
                            '<button type="button" class="action primary revest-qv-add">' + $t('Add to Cart') + '</button>' +
                            '<a class="action primary revest-qv-details" hidden>' + $t('View Details') + '</a>' +
                            '<div class="revest-qv-cart-message" role="status" aria-live="polite"></div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</section>';

        document.body.appendChild(modal);

        modal.addEventListener('click', function (event) {
            if (event.target.hasAttribute('data-qv-close')) {
                closeModal();
            }
        });
        $q('.revest-qv-add').addEventListener('click', addToCart);
        $q('.revest-qv-retry').addEventListener('click', function () {
            if (lastTrigger) {
                loadProduct(lastTrigger, true);
            }
        });

        return modal;
    }

    function isOpen() {
        return !!modal && modal.classList.contains('is-open');
    }

    function onKeydown(event) {
        if (!isOpen()) {
            return;
        }
        if (event.key === 'Escape' || event.key === 'Esc' || event.keyCode === 27) {
            event.preventDefault();
            closeModal();
        } else if (event.key === 'Tab') {
            trapFocus(event);
        }
    }

    function trapFocus(event) {
        var nodes = modal.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'
        );
        var focusable = Array.prototype.filter.call(nodes, function (node) {
            return node.offsetParent !== null;
        });
        var first;
        var last;

        if (!focusable.length) {
            return;
        }
        first = focusable[0];
        last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function showView(view, message) {
        $q('.revest-qv-loader').hidden = view !== 'loading';
        $q('.revest-qv-error').hidden = view !== 'error';
        $q('.revest-qv-product').hidden = view !== 'product';
        $q('.revest-qv-error-text').textContent = message || '';
        modal.setAttribute('aria-busy', view === 'loading' ? 'true' : 'false');
    }

    function openModal() {
        createModal();
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('revest-qv-open');
        $q('.revest-qv-close').focus();
    }

    function closeModal() {
        if (!modal || !isOpen()) {
            return;
        }
        if (request) {
            request.abort();
            request = null;
        }
        requestId++;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('revest-qv-open');
        if (lastTrigger && document.body.contains(lastTrigger)) {
            lastTrigger.focus();
        }
    }

    /* ---------- data loading (GraphQL) ---------- */

    function fetchProduct(sku, signal) {
        var headers = {'Content-Type': 'application/json', 'Accept': 'application/json'};
        var options;

        if (settings.storeCode) {
            headers.Store = settings.storeCode;
        }

        options = {
            method: 'POST',
            credentials: 'same-origin',
            headers: headers,
            body: JSON.stringify({query: QUERY, variables: {sku: sku}})
        };
        if (signal) {
            options.signal = signal;
        }

        return fetch(settings.graphqlUrl, options)
            .then(function (response) {
                return response.json().catch(function () {
                    throw new Error($t('Unable to load product.'));
                });
            })
            .then(function (payload) {
                var items = payload && payload.data && payload.data.products && payload.data.products.items;

                if (payload && payload.errors && payload.errors.length && !(items && items.length)) {
                    throw new Error($t('Unable to load product.'));
                }
                if (!items || !items.length) {
                    throw new Error($t('This product is currently unavailable.'));
                }
                return normalise(items[0]);
            });
    }

    function normalise(item) {
        var variants = (item.variants || []).filter(function (variant) {
            return variant && variant.product && variant.product.stock_status !== 'OUT_OF_STOCK';
        }).map(function (variant) {
            var attrs = {};
            (variant.attributes || []).forEach(function (attribute) {
                attrs[attribute.code] = attribute.value_index;
            });
            return {attrs: attrs, product: variant.product};
        });

        return {
            id: item.id ? parseInt(item.id, 10) : decodeUid(item.uid),
            sku: item.sku,
            type: item.__typename,
            name: item.name,
            inStock: item.stock_status !== 'OUT_OF_STOCK',
            // Luma sample data often has no short description, so fall back to a trimmed full description.
            description: htmlToText(item.short_description && item.short_description.html) ||
                truncate(htmlToText(item.description && item.description.html), 250),
            image: item.image && item.image.url,
            priceRange: item.price_range,
            hasRequiredOptions: (item.options || []).some(function (option) {
                return option && option.required;
            }),
            options: (item.configurable_options || []).map(function (option) {
                return {
                    id: option.attribute_id,
                    code: option.attribute_code,
                    label: option.label,
                    values: option.values || []
                };
            }),
            variants: variants
        };
    }

    function loadProduct(trigger, isRetry) {
        var sku = trigger.getAttribute('data-product-sku');
        var currentId = ++requestId;
        var controller = window.AbortController ? new AbortController() : null;

        if (request) {
            request.abort();
        }
        request = controller;
        lastTrigger = trigger;

        if (!isRetry) {
            openModal();
        }
        showView('loading');

        fetchProduct(sku, controller ? controller.signal : null)
            .then(function (product) {
                if (currentId !== requestId) {
                    return;
                }
                state = {
                    product: product,
                    selected: {},
                    selects: {},
                    url: trigger.getAttribute('data-product-url') || '#',
                    busy: false
                };
                renderProduct();
                showView('product');
            })
            .catch(function (error) {
                if (currentId !== requestId || (error && error.name === 'AbortError')) {
                    return;
                }
                showView('error', error.message || $t('Something went wrong.'));
            });
    }

    /* ---------- rendering ---------- */

    function renderProduct() {
        var product = state.product;

        $q('.revest-qv-title').textContent = product.name;
        $q('.revest-qv-description').textContent = product.description || $t('No description available.');
        $q('.revest-qv-qty').value = 1;
        setCartMessage('', false);
        renderOptions();
        refreshOptions();
        updateDisplay();
    }

    function renderOptions() {
        var container = $q('.revest-qv-options');
        container.innerHTML = '';

        state.product.options.forEach(function (option) {
            var wrapper = el('div', 'revest-qv-option');
            var id = 'revest-qv-attribute-' + option.id;
            var label = el('label', '', option.label || option.code);
            var select = el('select', 'revest-qv-super-attribute');
            var placeholder = el('option', '', $t('Choose an option...'));

            label.setAttribute('for', id);
            select.id = id;
            select.required = true;
            select.setAttribute('data-attribute-id', option.id);
            select.setAttribute('data-attribute-code', option.code);
            placeholder.value = '';
            select.appendChild(placeholder);

            option.values.forEach(function (value) {
                var opt = el('option', '', value.label);
                opt.value = value.value_index;
                select.appendChild(opt);
            });

            select.addEventListener('change', function () {
                state.selected[option.code] = select.value ? parseInt(select.value, 10) : null;
                refreshOptions();
                updateDisplay();
            });

            state.selects[option.code] = select;
            wrapper.appendChild(label);
            wrapper.appendChild(select);
            container.appendChild(wrapper);
        });
    }

    /** Disable option values that no in-stock variant can satisfy given the other selections. */
    function refreshOptions() {
        var product = state.product;

        product.options.forEach(function (option) {
            var select = state.selects[option.code];

            Array.prototype.forEach.call(select.options, function (opt) {
                var valueIndex;
                if (!opt.value) {
                    return;
                }
                valueIndex = parseInt(opt.value, 10);
                opt.disabled = !product.variants.some(function (variant) {
                    if (variant.attrs[option.code] !== valueIndex) {
                        return false;
                    }
                    return product.options.every(function (other) {
                        var chosen = state.selected[other.code];
                        return other.code === option.code || !chosen || variant.attrs[other.code] === chosen;
                    });
                });
            });
        });
    }

    function currentVariant() {
        var product = state.product;

        if (product.type !== 'ConfigurableProduct' || !product.options.length) {
            return null;
        }
        if (!product.options.every(function (option) { return state.selected[option.code]; })) {
            return null;
        }
        return product.variants.filter(function (variant) {
            return product.options.every(function (option) {
                return variant.attrs[option.code] === state.selected[option.code];
            });
        })[0] || null;
    }

    function renderPrice(variant) {
        var product = state.product;
        var range = variant ? variant.product.price_range : product.priceRange;
        var min = range.minimum_price;
        var max = range.maximum_price;
        var finalPrice = min.final_price.value;
        var regularPrice = min.regular_price.value;
        var currency = min.final_price.currency;
        var box = $q('.revest-qv-price');

        box.innerHTML = '';

        if (!variant && product.type === 'ConfigurableProduct' && max && max.final_price.value > finalPrice) {
            box.appendChild(el('span', 'revest-qv-price-from', $t('From') + ' '));
        }
        box.appendChild(el('span', 'revest-qv-price-final', formatPrice(finalPrice, currency)));
        if (regularPrice > finalPrice) {
            box.appendChild(el('s', 'revest-qv-price-old', formatPrice(regularPrice, currency)));
        }
    }

    function updateDisplay() {
        var product = state.product;
        var variant = currentVariant();
        var image = $q('.revest-qv-image');
        var imageUrl = (variant && variant.product.image && variant.product.image.url) || product.image;
        var stock = $q('.revest-qv-stock');
        var addButton = $q('.revest-qv-add');
        var details = $q('.revest-qv-details');
        var qtyLabel = $q('.revest-qv-qty-label');
        var supported = SUPPORTED_TYPES.indexOf(product.type) !== -1 && !product.hasRequiredOptions;
        var outOfStock = !product.inStock ||
            (product.type === 'ConfigurableProduct' && !product.variants.length);

        renderPrice(variant);

        if (imageUrl && image.getAttribute('src') !== imageUrl) {
            image.src = imageUrl;
        }
        image.alt = product.name;

        stock.hidden = !outOfStock;
        stock.textContent = outOfStock ? $t('Out of stock') : '';

        // Types that need more input than the modal offers are sent to the product page.
        details.hidden = supported;
        details.href = state.url;
        addButton.hidden = !supported;
        qtyLabel.hidden = !supported;

        state.canAdd = supported && !outOfStock;
        addButton.disabled = !state.canAdd || state.busy;
    }

    function setCartMessage(text, isError, withCartLink) {
        var box = $q('.revest-qv-cart-message');
        var link;

        box.textContent = text || '';
        box.classList.toggle('is-error', !!isError);

        if (text && withCartLink && settings.cartUrl) {
            link = el('a', 'revest-qv-cart-link', $t('View cart'));
            link.href = settings.cartUrl;
            box.appendChild(document.createTextNode(' '));
            box.appendChild(link);

            // Lets the shopper return to the listing and see the refreshed mini cart.
            link = el('button', 'revest-qv-continue', $t('Continue shopping'));
            link.type = 'button';
            link.setAttribute('data-qv-close', '');
            box.appendChild(link);
        }
    }

    /* ---------- add to cart (AJAX) ---------- */

    function getFormKey() {
        var key = $.mage.cookies.get('form_key');
        var input;

        if (!key) {
            input = document.querySelector('input[name="form_key"]');
            key = input ? input.value : '';
        }
        return key;
    }

    function setBusy(busy) {
        var button = $q('.revest-qv-add');
        state.busy = busy;
        button.disabled = busy || !state.canAdd;
        button.textContent = busy ? $t('Adding...') : $t('Add to Cart');
    }

    function addToCart() {
        var params = new URLSearchParams();
        var formKey = getFormKey();
        var quantity = parseFloat($q('.revest-qv-qty').value);
        var selects = modal.querySelectorAll('.revest-qv-super-attribute');
        var i;

        if (!state || !state.canAdd || state.busy) {
            return;
        }
        if (!formKey) {
            setCartMessage($t('Unable to validate your session. Please refresh the page.'), true);
            return;
        }
        if (!quantity || quantity < 1) {
            setCartMessage($t('Please enter a valid quantity.'), true);
            $q('.revest-qv-qty').focus();
            return;
        }

        params.append('form_key', formKey);
        params.append('product_id', state.product.id);
        params.append('qty', quantity);

        for (i = 0; i < selects.length; i++) {
            if (!selects[i].value) {
                setCartMessage($t('Please select all required product options.'), true);
                selects[i].focus();
                return;
            }
            params.append('super_attribute[' + selects[i].getAttribute('data-attribute-id') + ']', selects[i].value);
        }

        setBusy(true);
        setCartMessage('', false);

        fetch(settings.addUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: params.toString()
        })
            .then(function (response) {
                return response.json().catch(function () {
                    return {};
                }).then(function (data) {
                    if (!response.ok || !data.success) {
                        throw new Error(data.message || $t('Unable to add product to cart.'));
                    }
                    return data;
                });
            })
            .then(function (data) {
                setCartMessage(data.message, false, true);
                // Refresh the mini cart / counter without reloading the page.
                customerData.invalidate(['cart']);
                customerData.reload(['cart'], true);
            })
            .catch(function (error) {
                setCartMessage(error.message || $t('Unable to add product to cart.'), true);
            })
            .then(function () {
                setBusy(false);
            });
    }

    /* ---------- bootstrap ---------- */

    return function (config) {
        if (initialised) {
            return;
        }
        initialised = true;
        settings = config || {};

        $(document).on('click', '.revest-quickview-button', function (event) {
            event.preventDefault();
            loadProduct(this, false);
        });
        document.addEventListener('keydown', onKeydown);
    };
});
