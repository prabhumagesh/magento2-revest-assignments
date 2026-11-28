<?php
declare(strict_types=1);

namespace Revest\DeliveryInstructions\Model\Resolver;

use Magento\Framework\GraphQl\Config\Element\Field;
use Magento\Framework\GraphQl\Query\ResolverInterface;
use Magento\Framework\GraphQl\Schema\Type\ResolveInfo;

class OrderDeliveryInstructions implements ResolverInterface
{
    public function resolve(Field $field, $context, ResolveInfo $info, ?array $value = null, ?array $args = null): ?string
    {
        $order = $value['model'] ?? $value['order'] ?? null;
        if (is_object($order) && method_exists($order, 'getData')) {
            $text = $order->getData('delivery_instructions');
            return $text !== null && $text !== '' ? (string)$text : null;
        }
        return isset($value['delivery_instructions']) ? (string)$value['delivery_instructions'] : null;
    }
}
