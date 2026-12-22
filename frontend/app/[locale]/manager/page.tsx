"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  Title2,
} from "@fluentui/react-components";
import {
  ArrowRightRegular,
  ChartMultipleRegular,
  ClockRegular,
  FoodRegular,
  MoneyRegular,
  ShoppingBagRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { api } from "@/api";
import type { DashboardSummary, Meal, StoreStatus } from "@/api/types";
import { DataState } from "@/components/DataState";
import { AmbientMesh } from "@/components/AmbientMesh";
import { ManagerShell } from "@/components/ManagerShell";
import { useAuth } from "@/context/AppContext";
import { useApiResource } from "@/lib/useApiResource";

interface DashboardData {
  summary: DashboardSummary;
  status: StoreStatus;
  meals: Meal[];
}

export default function ManagerDashboardPage() {
  const t = useTranslations("ManagerDashboard");
  const locale = useLocale();
  const { manager } = useAuth();
  const money = (value: number) => new Intl.NumberFormat(
    locale === "fr" ? "fr-FR" : "en-US",
    { style: "currency", currency: "USD", maximumFractionDigits: 0 },
  ).format(value);
  const { resource, retry } = useApiResource<DashboardData>("manager-dashboard", async () => {
    const [summary, status, meals] = await Promise.all([
      api.getManagerDashboard(),
      api.getStoreStatus(),
      api.listManagerMeals(),
    ]);
    return { summary, status, meals };
  });

  return (
    <ManagerShell>
      <div className="manager-page">
        <DataState
          resource={resource}
          retry={retry}
          emptyWhen={(data) => data.summary.ordersToday === 0 && data.summary.recentOrders.length === 0}
          emptyTitle={t("emptyTitle")}
          emptyMessage={t("emptyMessage")}
          emptyAction={<NextLink href="/manager/orders"><Button appearance="primary">{t("openControls")}</Button></NextLink>}
        >
          {(data) => (
            <>
              <section className="dashboard-hero">
                <AmbientMesh id="manager-dashboard" />
                <span className="eyebrow">{t("eyebrow")}</span>
                <h1>{t(new Date().getHours() < 12 ? "morning" : "evening", { name: manager?.name.split(" ")[0] ?? t("team") })}</h1>
                <p>
                  {data.status.acceptsOrders
                    ? t("openDescription")
                    : data.status.pauseReason || t("pausedDescription")}
                </p>
                <div className="form-actions">
                  <Badge appearance="filled" color={data.status.acceptsOrders ? "success" : "warning"}>
                    {data.status.acceptsOrders ? t("accepting") : t("paused")}
                  </Badge>
                  <NextLink href="/manager/orders">
                    <Button appearance="primary" icon={<ArrowRightRegular />}>{t("manageOrders")}</Button>
                  </NextLink>
                  <NextLink href="/manager/menu"><Button appearance="secondary">{t("updateMenu")}</Button></NextLink>
                </div>
              </section>

              <section className="kpi-grid" aria-label={t("metrics")}>
                <article className="kpi-card">
                  <span className="kpi-card__label"><ShoppingBagRegular /> {t("ordersToday")}</span>
                  <strong className="kpi-card__value">{data.summary.ordersToday}</strong>
                  <span className="kpi-card__meta">{t("beingPrepared", { count: data.summary.preparingOrders })}</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-card__label"><MoneyRegular /> {t("salesToday")}</span>
                  <strong className="kpi-card__value">{money(data.summary.salesToday)}</strong>
                  <span className="kpi-card__meta">{t("aboveYesterday", { percent: data.summary.salesChangePercent })}</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-card__label"><ClockRegular /> {t("averageDelivery")}</span>
                  <strong className="kpi-card__value">{t("minutes", { count: data.summary.averageDeliveryMinutes })}</strong>
                  <span className="kpi-card__meta">{t("deliveryTarget")}</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-card__label"><FoodRegular /> {t("mealsAvailable")}</span>
                  <strong className="kpi-card__value">{data.summary.publishedMeals} / {data.summary.totalMeals}</strong>
                  <span className="kpi-card__meta">{t("pausedMeals", { count: data.summary.totalMeals - data.summary.publishedMeals })}</span>
                </article>
              </section>

              <section className="manager-panels">
                <Card className="manager-panel">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">{t("attention")}</span>
                      <Title2>{t("incomingOrders")}</Title2>
                    </div>
                    <NextLink href="/manager/orders">{t("viewOrders")}</NextLink>
                  </div>
                  {data.summary.recentOrders.length === 0 ? (
                    <Body1 className="subtle-copy">{t("noOrders")}</Body1>
                  ) : (
                    <div className="manager-table-wrap">
                      <Table className="manager-table" aria-label={t("recentOrders")}>
                        <TableHeader>
                          <TableRow>
                            <TableHeaderCell>{t("order")}</TableHeaderCell>
                            <TableHeaderCell>{t("customer")}</TableHeaderCell>
                            <TableHeaderCell>{t("items")}</TableHeaderCell>
                            <TableHeaderCell>{t("status")}</TableHeaderCell>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.summary.recentOrders.slice(0, 4).map((order) => (
                            <TableRow key={order.id}>
                              <TableCell><Text weight="semibold">#{order.id}</Text></TableCell>
                              <TableCell>{order.customer.name}</TableCell>
                              <TableCell>{order.items.length}</TableCell>
                              <TableCell>
                                <Badge appearance="tint" color={order.status === "delivered" ? "success" : "warning"} className="status-label">
                                  {order.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  <div className="form-actions">
                    <NextLink href="/manager/orders"><Button appearance="primary" icon={<ArrowRightRegular />}>{t("openQueue")}</Button></NextLink>
                  </div>
                </Card>
                <Card className="manager-panel">
                  <div className="section-heading"><span className="eyebrow">{t("storefront")}</span></div>
                  <img className="meal-card__image" src={data.meals.find((meal) => meal.published)?.image ?? "/meals/burger.jpg"} alt="Published meal shown on the FOODIE customer menu" />
                  <h2 className="meal-card__name">{t("guestPreview")}</h2>
                  <Body1 className="subtle-copy">{t("publishedDescription")}</Body1>
                  <div className="form-actions">
                    <NextLink href="/manager/menu"><Button appearance="primary" icon={<FoodRegular />}>{t("updateMeals")}</Button></NextLink>
                    <NextLink href="/"><Button appearance="secondary">{t("previewStorefront")}</Button></NextLink>
                  </div>
                </Card>
              </section>
              <Card className="manager-panel">
                <div className="section-heading">
                  <h2><ChartMultipleRegular /> {t("insights")}</h2>
                  <Badge appearance="tint">{t("updated")}</Badge>
                </div>
                <Body1 className="subtle-copy">{t("insightSummary", { percent: data.summary.salesChangePercent, minutes: data.summary.averageDeliveryMinutes })}</Body1>
              </Card>
            </>
          )}
        </DataState>
      </div>
    </ManagerShell>
  );
}
