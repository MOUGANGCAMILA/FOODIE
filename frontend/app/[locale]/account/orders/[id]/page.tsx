"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Title2,
} from "@fluentui/react-components";
import {
  ArrowRightRegular,
  CheckmarkRegular,
  ClockRegular,
  LocationRegular,
  VehicleTruckRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { api } from "@/api";
import type { FoodieOrder, OrderStatus } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { DataState } from "@/components/DataState";
import { useApiResource } from "@/lib/useApiResource";
import { orderProgressIndex } from "@/lib/order";

export default function OrderTrackingPage() {
  const t = useTranslations("OrderTracking");
  const locale = useLocale();
  const { id } = useParams<{ id: string }>();
  const { resource, retry } = useApiResource<FoodieOrder | null>(
    `customer-order-${id}`,
    () => api.getCustomerOrder(id),
  );
  const deliverySteps = [
    { label: t("received"), detail: t("receivedDetail"), icon: <CheckmarkRegular /> },
    { label: t("preparing"), detail: t("preparingDetail"), icon: <ClockRegular /> },
    { label: t("pickup"), detail: t("pickupDetail"), icon: <VehicleTruckRegular /> },
    { label: t("delivered"), detail: t("deliveredDetail"), icon: <CheckmarkRegular /> },
  ];
  const statusLabels: Record<OrderStatus, string> = {
    confirmed: t("statusConfirmed"),
    preparing: t("statusPreparing"),
    ready: t("statusReady"),
    dispatched: t("statusDispatched"),
    delivered: t("statusDelivered"),
    cancelled: t("statusCancelled"),
  };

  return (
    <CustomerShell>
      <div className="page-stack">
        <DataState
          resource={resource}
          retry={retry}
          emptyTitle={t("notFound")}
          emptyMessage={t("signInDescription")}
          emptyAction={<NextLink href="/account"><Button appearance="primary">{t("openAccount")}</Button></NextLink>}
        >
          {(order) => {
            if (!order) return <Card className="empty-state"><Title2>{t("unavailable")}</Title2></Card>;
            const rawProgress = orderProgressIndex(order.status);
            const progress = order.status === "dispatched" ? 2 : rawProgress;
            return (
              <>
                <section className="tracking-banner">
                  <Badge appearance="filled" color={order.status === "delivered" ? "success" : "warning"}>
                    {statusLabels[order.status]}
                  </Badge>
                  <h1>{order.status === "delivered" ? t("enjoy") : t("inCare")}</h1>
                  <p>{t("arrival", { id: order.id, minutes: order.estimatedDeliveryMinutes, address: order.address.address })}</p>
                </section>
                <section className="tracking-layout">
                  <Card className="section-card card-body">
                    <div className="section-heading">
                      <h2><VehicleTruckRegular /> {t("progress")}</h2>
                      <Badge appearance="tint" className="status-label">{statusLabels[order.status]}</Badge>
                    </div>
                    <div className="timeline">
                      {deliverySteps.map((step, index) => {
                        const done = index < progress || order.status === "delivered";
                        const active = index === progress;
                        return (
                          <div
                            className={`timeline-step${done ? " timeline-step--done" : ""}${active ? " timeline-step--active" : ""}`}
                            key={step.label}
                          >
                            <span className="timeline-dot">{step.icon}</span>
                            <span>
                              <strong>{step.label}</strong>
                              <br />
                              <Body1 className="subtle-copy">{index === 0
                                ? `${new Date(order.createdAt).toLocaleTimeString(locale === "fr" ? "fr-FR" : "en-US", { hour: "numeric", minute: "2-digit" })} · ${step.detail}`
                                : step.detail}</Body1>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="detail-price-row">
                      <span className="inline-actions"><LocationRegular /> {t("address")}</span>
                      <strong>{order.address.address}, {order.address.city}</strong>
                    </div>
                  </Card>
                  <Card className="section-card card-body">
                    <div className="section-heading"><h2><ClockRegular /> {t("inOrder")}</h2></div>
                    {order.items.map((item) => (
                      <div className="basket-line" key={item.mealId}>
                        <img className="basket-line__image" src={item.image} alt={item.mealName} />
                        <div className="basket-line__main">
                          <strong>{item.mealName} × {item.quantity}</strong>
                          <Body1 className="subtle-copy">${(item.unitPrice * item.quantity).toFixed(2)}</Body1>
                        </div>
                      </div>
                    ))}
                    <div className="total-row total-row--grand"><span>{t("cashOnDelivery")}</span><strong>${order.total.toFixed(2)}</strong></div>
                    <CardHeader
                      header={<strong>{t("needHelp")}</strong>}
                      description={t("contact", { id: order.id })}
                    />
                    <div className="inline-actions">
                      <NextLink href="/"><Button appearance="primary" icon={<ArrowRightRegular />}>{t("orderAgain")}</Button></NextLink>
                      <NextLink href="/account">{t("myAccount")}</NextLink>
                    </div>
                  </Card>
                </section>
              </>
            );
          }}
        </DataState>
      </div>
    </CustomerShell>
  );
}
