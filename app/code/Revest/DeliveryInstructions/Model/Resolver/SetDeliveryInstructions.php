<?php
declare(strict_types=1);

namespace Revest\DeliveryInstructions\Model\Resolver;

use Magento\Customer\Model\Session as CustomerSession;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\GraphQl\Config\Element\Field;
use Magento\Framework\GraphQl\Exception\GraphQlAuthorizationException;
use Magento\Framework\GraphQl\Exception\GraphQlInputException;
use Magento\Framework\GraphQl\Exception\GraphQlNoSuchEntityException;
use Magento\Framework\GraphQl\Query\ResolverInterface;
use Magento\Framework\GraphQl\Schema\Type\ResolveInfo;
use Magento\Quote\Api\CartRepositoryInterface;
use Magento\Quote\Model\MaskedQuoteIdToQuoteIdInterface;
use Psr\Log\LoggerInterface;

/**
 * cart_id rules:
 *  - Guest cart: the masked ID (window.checkoutConfig.quoteData.entity_id holds the masked ID for guests).
 *    A raw numeric ID is never accepted for a guest cart.
 *  - Customer cart: numeric quote ID or masked ID. Ownership is verified against the bearer token
 *    (GraphQL clients) or the logged-in customer session (storefront checkout).
 */
class SetDeliveryInstructions implements ResolverInterface
{
    public function __construct(
        private readonly CartRepositoryInterface $cartRepository,
        private readonly MaskedQuoteIdToQuoteIdInterface $maskedQuoteIdToQuoteId,
        private readonly CustomerSession $customerSession,
        private readonly LoggerInterface $logger
    ) {
    }

    public function resolve(Field $field, $context, ResolveInfo $info, ?array $value = null, ?array $args = null): array
    {
        $input = $args['input'] ?? [];
        $cartId = trim((string)($input['cart_id'] ?? ''));
        $instructions = trim((string)($input['delivery_instructions'] ?? ''));

        if ($cartId === '') {
            throw new GraphQlInputException(__('A valid cart ID is required.'));
        }
        if (mb_strlen($instructions) > 250) {
            throw new GraphQlInputException(__('Delivery instructions cannot exceed 250 characters.'));
        }

        try {
            $isNumeric = ctype_digit($cartId);
            $quoteId = $isNumeric ? (int)$cartId : (int)$this->maskedQuoteIdToQuoteId->execute($cartId);
            $quote = $this->cartRepository->getActive($quoteId);

            $quoteCustomerId = (int)$quote->getCustomerId();
            if ($quoteCustomerId === 0) {
                if ($isNumeric) {
                    throw new GraphQlAuthorizationException(__('Guest carts must be addressed by masked cart ID.'));
                }
            } elseif ($quoteCustomerId !== (int)$context->getUserId() && $quoteCustomerId !== $this->sessionCustomerId()) {
                throw new GraphQlAuthorizationException(__('The cart does not belong to the current customer.'));
            }

            $quote->setData('delivery_instructions', $instructions !== '' ? $instructions : null);
            $this->cartRepository->save($quote);
        } catch (GraphQlInputException | GraphQlAuthorizationException | GraphQlNoSuchEntityException $e) {
            throw $e;
        } catch (NoSuchEntityException $e) {
            throw new GraphQlNoSuchEntityException(__('Could not find a cart with ID "%1"', $cartId));
        } catch (\Throwable $e) {
            $this->logger->error('Delivery instructions save failed.', ['cart_id' => $cartId, 'exception' => $e->getMessage()]);
            throw new GraphQlInputException(__('Unable to save delivery instructions.'));
        }

        return ['success' => true, 'cart_id' => $cartId, 'delivery_instructions' => $instructions];
    }

    private function sessionCustomerId(): int
    {
        try {
            return $this->customerSession->isLoggedIn() ? (int)$this->customerSession->getCustomerId() : 0;
        } catch (\Throwable $e) {
            return 0;
        }
    }
}
