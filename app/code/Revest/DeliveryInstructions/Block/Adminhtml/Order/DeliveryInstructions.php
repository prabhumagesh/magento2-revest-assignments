<?php
declare(strict_types=1);

namespace Revest\DeliveryInstructions\Block\Adminhtml\Order;

use Magento\Backend\Block\Template;
use Magento\Backend\Block\Template\Context;
use Magento\Sales\Api\OrderRepositoryInterface;

class DeliveryInstructions extends Template
{
    public function __construct(
        Context $context,
        private readonly OrderRepositoryInterface $orderRepository,
        array $data = []
    ) {
        parent::__construct($context, $data);
    }

    public function getInstructions(): ?string
    {
        $orderId = (int)$this->getRequest()->getParam('order_id');
        if (!$orderId) {
            return null;
        }
        try {
            $value = $this->orderRepository->get($orderId)->getData('delivery_instructions');
            return $value !== null && $value !== '' ? (string)$value : null;
        } catch (\Throwable $e) {
            return null;
        }
    }
}
