<?php
declare(strict_types=1);

namespace Revest\QuickView\Plugin\Catalog;

use Magento\Catalog\Block\Product\ListProduct;
use Magento\Catalog\Model\Product;
use Magento\Framework\Escaper;
use Revest\QuickView\Model\Config;

/**
 * Appends a "Quick View" button to every product card in the listing.
 */
class ProductListPlugin
{
    public function __construct(
        private readonly Escaper $escaper,
        private readonly Config $config
    ) {
    }

    public function afterGetProductDetailsHtml(
        ListProduct $subject,
        string $result,
        Product $product
    ): string {
        if (!$this->config->isEnabled((int) $product->getStoreId())) {
            return $result;
        }

        $button = sprintf(
            '<div class="revest-quickview-wrapper">'
            . '<button type="button" class="action revest-quickview-button"'
            . ' data-product-sku="%s" data-product-id="%d" data-product-url="%s"'
            . ' aria-haspopup="dialog" aria-label="%s"><span>%s</span></button></div>',
            $this->escaper->escapeHtmlAttr((string) $product->getSku()),
            (int) $product->getId(),
            $this->escaper->escapeUrl((string) $product->getProductUrl()),
            $this->escaper->escapeHtmlAttr((string) __('Quick View: %1', (string) $product->getName())),
            $this->escaper->escapeHtml(__('Quick View'))
        );

        return $result . $button;
    }
}
