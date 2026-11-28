<?php

declare(strict_types=1);

namespace Revest\CustomFeatures\Observer;

use Magento\Customer\Model\Session as CustomerSession;
use Magento\Framework\App\Request\Http;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Psr\Log\LoggerInterface;

/**
 * Saves a row in revest_wishlist_share_log every time a customer
 * successfully shares a wishlist by email (event: wishlist_share).
 */
class LogWishlistShare implements ObserverInterface
{
    private const TABLE_NAME = 'revest_wishlist_share_log';

    public function __construct(
        private readonly ResourceConnection $resourceConnection,
        private readonly CustomerSession $customerSession,
        private readonly Http $request,
        private readonly LoggerInterface $logger
    ) {
    }

    public function execute(Observer $observer): void
    {
        try {
            $wishlist = $observer->getEvent()->getWishlist();

            if (!$wishlist || !$wishlist->getId()) {
                return;
            }

            // Recipient emails submitted in the wishlist share form.
            $emails = $this->request->getPost('emails');

            if (is_string($emails)) {
                $emails = explode(',', $emails);
            }

            if (!is_array($emails)) {
                return;
            }

            // Trim and remove empty / duplicate addresses.
            $emails = array_values(array_unique(array_filter(array_map('trim', $emails))));

            if (empty($emails)) {
                return;
            }

            $customer = $this->customerSession->getCustomer();
            $senderEmail = (string) $customer->getEmail();

            if ($senderEmail === '') {
                return;
            }

            $connection = $this->resourceConnection->getConnection();
            $connection->insert(
                $this->resourceConnection->getTableName(self::TABLE_NAME),
                [
                    'customer_id'      => $customer->getId() ? (int) $customer->getId() : null,
                    'wishlist_id'      => (int) $wishlist->getId(),
                    'sender_email'     => $senderEmail,
                    'recipient_emails' => implode(', ', $emails),
                ]
            );
        } catch (\Throwable $e) {
            // Logging must never break the customer's share action.
            $this->logger->error('Revest_CustomFeatures: wishlist share log failed: ' . $e->getMessage());
        }
    }
}
