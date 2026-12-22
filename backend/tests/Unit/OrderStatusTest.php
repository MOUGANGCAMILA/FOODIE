<?php

namespace Tests\Unit;

use App\Enums\OrderStatus;
use PHPUnit\Framework\TestCase;

class OrderStatusTest extends TestCase
{
    public function test_only_declared_next_statuses_are_allowed(): void
    {
        self::assertTrue(OrderStatus::Confirmed->mayAdvanceTo(OrderStatus::Preparing));
        self::assertTrue(OrderStatus::Ready->mayAdvanceTo(OrderStatus::Cancelled));
        self::assertFalse(OrderStatus::Confirmed->mayAdvanceTo(OrderStatus::Delivered));
        self::assertFalse(OrderStatus::Delivered->mayAdvanceTo(OrderStatus::Cancelled));
    }

    public function test_every_order_status_has_the_expected_next_statuses(): void
    {
        self::assertSame([OrderStatus::Preparing, OrderStatus::Cancelled], OrderStatus::Confirmed->nextStatuses());
        self::assertSame([OrderStatus::Ready, OrderStatus::Cancelled], OrderStatus::Preparing->nextStatuses());
        self::assertSame([OrderStatus::Dispatched, OrderStatus::Cancelled], OrderStatus::Ready->nextStatuses());
        self::assertSame([OrderStatus::Delivered], OrderStatus::Dispatched->nextStatuses());
        self::assertSame([], OrderStatus::Delivered->nextStatuses());
        self::assertSame([], OrderStatus::Cancelled->nextStatuses());
    }
}
