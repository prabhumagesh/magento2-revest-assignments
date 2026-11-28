<?php
declare(strict_types=1);

namespace Revest\DeliveryInstructions\Plugin\Checkout;

use Magento\Checkout\Api\Data\ShippingInformationInterface;
use Magento\Checkout\Model\ShippingInformationManagement;
use Magento\Framework\Exception\InputException;
use Magento\Quote\Api\CartRepositoryInterface;

/**
 * Persists the value sent along with the shipping-information request.
 * This path works for guests and logged-in customers (no GraphQL auth needed).
 */
class SaveDeliveryInstructions
{
    public function __construct(private readonly CartRepositoryInterface $cartRepository)
    {
    }

    public function beforeSaveAddressInformation(
        ShippingInformationManagement $subject,
        $cartId,
        ShippingInformationInterface $addressInformation
    ): void {
        $extension = $addressInformation->getExtensionAttributes();
        if (!$extension || $extension->getDeliveryInstructions() === null) {
            return;
        }
        $text = trim((string)$extension->getDeliveryInstructions());
        if (mb_strlen($text) > 250) {
            throw new InputException(__('Delivery instructions cannot exceed 250 characters.'));
        }
        $quote = $this->cartRepository->getActive((int)$cartId);
        $quote->setData('delivery_instructions', $text !== '' ? $text : null);
        $this->cartRepository->save($quote);
    }
}
