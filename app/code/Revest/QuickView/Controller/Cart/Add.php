<?php
declare(strict_types=1);

namespace Revest\QuickView\Controller\Cart;

use Magento\Checkout\Model\Cart;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Data\Form\FormKey\Validator as FormKeyValidator;
use Magento\Framework\Exception\LocalizedException;
use Psr\Log\LoggerInterface;
use Throwable;

/**
 * AJAX add-to-cart for the Quick View modal (simple, virtual and configurable products).
 * The "cart" customer-data section is invalidated for this action in etc/frontend/sections.xml.
 */
class Add implements HttpPostActionInterface
{
    public function __construct(
        private readonly RequestInterface $request,
        private readonly JsonFactory $jsonFactory,
        private readonly Cart $cart,
        private readonly FormKeyValidator $formKeyValidator,
        private readonly LoggerInterface $logger
    ) {
    }

    public function execute()
    {
        $result = $this->jsonFactory->create();

        if (!$this->formKeyValidator->validate($this->request)) {
            return $result->setHttpResponseCode(400)->setData([
                'success' => false,
                'message' => (string) __('Your session has expired. Please refresh the page.')
            ]);
        }

        $productId = (int) $this->request->getParam('product_id');
        $qty = max(1.0, (float) $this->request->getParam('qty', 1));
        $superAttributes = $this->request->getParam('super_attribute', []);

        if ($productId <= 0) {
            return $result->setHttpResponseCode(400)->setData([
                'success' => false,
                'message' => (string) __('Invalid product.')
            ]);
        }

        $params = ['qty' => $qty];

        if (is_array($superAttributes) && $superAttributes) {
            $params['super_attribute'] = [];
            foreach ($superAttributes as $attributeId => $optionId) {
                $attributeId = (int) $attributeId;
                $optionId = (int) $optionId;
                if ($attributeId > 0 && $optionId > 0) {
                    $params['super_attribute'][$attributeId] = $optionId;
                }
            }
        }

        try {
            $this->cart->addProduct($productId, $params);
            $this->cart->save();
            $this->cart->getCheckoutSession()->setCartWasUpdated(true);

            return $result->setData([
                'success' => true,
                'message' => (string) __('You added the product to your shopping cart.')
            ]);
        } catch (LocalizedException $exception) {
            return $result->setHttpResponseCode(400)->setData([
                'success' => false,
                'message' => $exception->getMessage()
            ]);
        } catch (Throwable $exception) {
            $this->logger->critical($exception);

            return $result->setHttpResponseCode(500)->setData([
                'success' => false,
                'message' => (string) __('Unable to add this product to the cart.')
            ]);
        }
    }
}
