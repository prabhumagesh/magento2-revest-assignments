<?php
declare(strict_types=1);

namespace Revest\QuickView\ViewModel;

use Magento\Framework\Locale\FormatInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\Framework\UrlInterface;
use Magento\Framework\View\Element\Block\ArgumentInterface;
use Magento\Store\Model\StoreManagerInterface;
use Revest\QuickView\Model\Config;

/**
 * Supplies the runtime configuration for the quick-view JS component.
 */
class QuickViewConfig implements ArgumentInterface
{
    public function __construct(
        private readonly Config $config,
        private readonly StoreManagerInterface $storeManager,
        private readonly UrlInterface $urlBuilder,
        private readonly FormatInterface $localeFormat,
        private readonly Json $json
    ) {
    }

    public function isEnabled(): bool
    {
        return $this->config->isEnabled((int) $this->storeManager->getStore()->getId());
    }

    public function getJsConfig(): string
    {
        $store = $this->storeManager->getStore();

        return (string) $this->json->serialize([
            // Magento's GraphQL endpoint; the store view is selected with the "Store" header.
            'graphqlUrl'  => rtrim($store->getBaseUrl(UrlInterface::URL_TYPE_WEB), '/') . '/graphql',
            'storeCode'   => $store->getCode(),
            'addUrl'      => $this->urlBuilder->getUrl('revest_quickview/cart/add'),
            'cartUrl'     => $this->urlBuilder->getUrl('checkout/cart'),
            'priceFormat' => $this->localeFormat->getPriceFormat()
        ]);
    }
}
