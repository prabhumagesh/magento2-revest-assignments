<?php

namespace Revest\CustomFeatures\Controller\Adminhtml\ShareLog;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\View\Result\PageFactory;

class Index extends Action
{
    public const ADMIN_RESOURCE = 'Revest_CustomFeatures::sharelog';

    protected PageFactory $resultPageFactory;

    public function __construct(
        Context $context,
        PageFactory $resultPageFactory
    ) {
        parent::__construct($context);
        $this->resultPageFactory = $resultPageFactory;
    }

    public function execute()
    {
        $resultPage = $this->resultPageFactory->create();
        $resultPage->setActiveMenu('Revest_CustomFeatures::sharelog');
        $resultPage->getConfig()->getTitle()->prepend(__('Wishlist Share Logs'));

        return $resultPage;
    }
}
