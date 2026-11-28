<?php

declare(strict_types=1);

namespace Revest\CustomFeatures\Model\ResourceModel;

use Magento\Framework\Model\ResourceModel\Db\AbstractDb;

class ShareLog extends AbstractDb
{
    protected function _construct(): void
    {
        $this->_init('revest_wishlist_share_log', 'entity_id');
    }
}
