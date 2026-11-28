<?php
declare(strict_types=1);

namespace Revest\DeliveryInstructions\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;

class CopyToOrder implements ObserverInterface
{
    public function execute(Observer $observer): void
    {
        $quote = $observer->getEvent()->getQuote();
        $order = $observer->getEvent()->getOrder();
        if ($quote && $order) {
            $order->setData('delivery_instructions', $quote->getData('delivery_instructions'));
        }
    }
}
