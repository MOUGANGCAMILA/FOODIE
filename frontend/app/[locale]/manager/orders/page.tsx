"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Switch,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Title2,
} from "@fluentui/react-components";
import {
  CalendarRegular,
  CheckmarkRegular,
  ClockRegular,
  SettingsRegular,
  VehicleTruckRegular,
} from "@fluentui/react-icons";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { FoodieOrder, OrderStatus, StoreStatus, StoreStatusInput, WeeklyHours } from "@/api/types";
import { DataState } from "@/components/DataState";
import { ManagerShell } from "@/components/ManagerShell";
import { AmbientMesh } from "@/components/AmbientMesh";
import { nextOrderStatus } from "@/lib/order";
import { useApiResource } from "@/lib/useApiResource";

interface OrdersData {
  orders: FoodieOrder[];
  status: StoreStatus;
  hours: WeeklyHours[];
}

function nextAction(status: OrderStatus, labels: Partial<Record<OrderStatus, string>>, completeLabel: string): string {
  if (status === "confirmed") return labels.confirmed ?? completeLabel;
  const next = nextOrderStatus(status);
  if (!next) return completeLabel;
  return labels[next] ?? completeLabel;
}

export default function ManagerOrdersPage() {
  const t = useTranslations("ManagerOrders");
  const orderStatusName: Record<OrderStatus, string> = {
    confirmed: t("statusNew"),
    preparing: t("statusPreparing"),
    ready: t("statusReady"),
    dispatched: t("statusDispatched"),
    delivered: t("statusDelivered"),
    cancelled: t("statusCancelled"),
  };
  const nextActionName: Partial<Record<OrderStatus, string>> = {
    confirmed: t("actionAccept"),
    preparing: t("actionPreparing"),
    ready: t("actionReady"),
    dispatched: t("actionDispatch"),
    delivered: t("actionDelivered"),
  };
  const dayNames: Record<string, string> = {
    Monday: t("days.monday"),
    Tuesday: t("days.tuesday"),
    Wednesday: t("days.wednesday"),
    Thursday: t("days.thursday"),
    Friday: t("days.friday"),
    Saturday: t("days.saturday"),
    Sunday: t("days.sunday"),
  };
  const [hours, setHours] = useState<WeeklyHours[]>([]);
  const [status, setStatus] = useState<StoreStatusInput>({
    isOpen: true,
    acceptsOrders: true,
    pauseReason: "",
    estimatedDeliveryMinutes: 32,
  });
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { resource, retry } = useApiResource<OrdersData>("manager-orders", async () => {
    const [orders, store, weekly] = await Promise.all([
      api.listManagerOrders(),
      api.getStoreStatus(),
      api.getStoreHours(),
    ]);
    return { orders, status: store, hours: weekly };
  });

  useEffect(() => {
    if (resource.status !== "data") return;
    setHours(resource.data.hours);
    setStatus({
      isOpen: resource.data.status.isOpen,
      acceptsOrders: resource.data.status.acceptsOrders,
      pauseReason: resource.data.status.pauseReason,
      estimatedDeliveryMinutes: resource.data.status.estimatedDeliveryMinutes,
    });
  }, [resource]);

  const visibleOrders = useMemo(() => {
    if (resource.status !== "data") return [];
    return resource.data.orders.filter((order) => {
      const active = !["delivered", "cancelled"].includes(order.status);
      const matchesFilter = filter === "all" || (filter === "active" ? active : !active);
      const haystack = `${order.id} ${order.customer.name} ${order.address.address}`.toLowerCase();
      return matchesFilter && haystack.includes(search.toLowerCase());
    });
  }, [resource, filter, search]);

  async function saveStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const saved = await api.updateStoreStatus({
        ...status,
        acceptsOrders: status.isOpen && status.acceptsOrders,
      });
      setStatus({
        isOpen: saved.isOpen,
        acceptsOrders: saved.acceptsOrders,
        pauseReason: saved.pauseReason,
        estimatedDeliveryMinutes: saved.estimatedDeliveryMinutes,
      });
      setNotice(t("serviceSaved"));
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("serviceSaveError"));
    } finally {
      setBusy(false);
    }
  }

  async function saveHours(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.updateStoreHours(hours);
      setNotice(t("hoursSaved"));
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("hoursSaveError"));
    } finally {
      setBusy(false);
    }
  }

  async function advanceOrder(order: FoodieOrder) {
    const next = nextOrderStatus(order.status);
    if (!next) return;
    setError(null);
    setNotice(null);
    try {
      await api.updateOrderStatus(order.id, next);
      setNotice(t("orderUpdated", { id: order.id, status: orderStatusName[next].toLowerCase() }));
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("orderSaveError"));
    }
  }

  return (
    <ManagerShell>
      <div className="manager-page">
        <Card className="dashboard-hero manager-list-hero">
          <AmbientMesh id="manager-orders" />
          <div>
            <span className="eyebrow">{t("eyebrow")}</span>
            <h1>{t("title")}</h1>
            <p>{t("description")}</p>
          </div>
          <div className="form-actions">
            {resource.status === "data" && (
              <Badge appearance="filled" color={resource.data.status.acceptsOrders ? "success" : "warning"}>
                {resource.data.status.acceptsOrders ? t("currentlyOpen") : t("ordersPaused")}
              </Badge>
            )}
            <Button appearance="primary" icon={<SettingsRegular />} onClick={() => document.getElementById("service-controls")?.scrollIntoView({ behavior: "smooth" })}>
              {t("updateServiceStatus")}
            </Button>
          </div>
        </Card>
        {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
        {notice && <MessageBar intent="success"><MessageBarBody>{notice}</MessageBarBody></MessageBar>}
        <DataState
          resource={resource}
          retry={retry}
          emptyWhen={(data) => data.orders.length === 0 && data.hours.length === 0}
          emptyTitle={t("emptyTitle")}
          emptyMessage={t("emptyMessage")}
          emptyAction={<Button appearance="primary" icon={<SettingsRegular />} onClick={retry}>{t("refreshControls")}</Button>}
        >
          {(data) => (
            <>
              <section className="service-row" id="service-controls">
                <Card className="manager-panel" id="incoming-orders">
                  <div className="section-heading">
                    <div><span className="eyebrow">{t("orderControls")}</span><Title2>{t("availability")}</Title2></div>
                    <Badge appearance="tint" color={status.acceptsOrders && status.isOpen ? "success" : "warning"}>
                      {status.acceptsOrders && status.isOpen ? t("acceptingOrders") : t("paused")}
                    </Badge>
                  </div>
                  <form className="form-stack" onSubmit={(event) => void saveStatus(event)}>
                    <Switch
                      checked={status.isOpen}
                      onChange={(_event, value) => setStatus((current) => ({
                        ...current,
                        isOpen: value.checked,
                        acceptsOrders: value.checked && current.acceptsOrders,
                      }))}
                      label={t("openToday")}
                    />
                    <Switch
                      checked={status.acceptsOrders}
                      onChange={(_event, value) => setStatus((current) => ({
                        ...current,
                        acceptsOrders: value.checked,
                      }))}
                      label={t("acceptNewOrders")}
                      disabled={!status.isOpen}
                    />
                    <Field label={t("pauseMessage")}>
                      <Input
                        value={status.pauseReason}
                        onChange={(_event, value) => setStatus((current) => ({ ...current, pauseReason: value.value }))}
                        placeholder={t("pausePlaceholder")}
                      />
                    </Field>
                    <Field label={t("estimatedDelivery")}>
                      <Input
                        type="number"
                        min={1}
                        value={String(status.estimatedDeliveryMinutes)}
                        onChange={(_event, value) => setStatus((current) => ({
                          ...current,
                          estimatedDeliveryMinutes: Math.max(1, Number(value.value) || 1),
                        }))}
                      />
                    </Field>
                    <div className="warning-note">{t("customersCanBrowse")}</div>
                    <Button type="submit" appearance="primary" disabled={busy}>{t("saveServiceStatus")}</Button>
                  </form>
                </Card>
                <Card className="manager-panel">
                  <div className="section-heading">
                  <div><span className="eyebrow">{t("deliveryEstimate")}</span><Title2>{t("guestExpectation")}</Title2></div>
                    <ClockRegular />
                  </div>
                  <strong className="kpi-card__value">{t("minutes", { count: status.estimatedDeliveryMinutes })}</strong>
                  <Body1 className="subtle-copy">{t("deliveryDescription")}</Body1>
                  <div className="inline-actions">
                    <Badge appearance="tint" color={status.acceptsOrders ? "success" : "warning"}>
                      {status.acceptsOrders ? t("availableToOrder") : t("orderingPaused")}
                    </Badge>
                  </div>
                </Card>
              </section>

              <Card className="manager-panel">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">{t("weeklySchedule")}</span>
                    <Title2><CalendarRegular /> {t("openingHours")}</Title2>
                    <Body1 className="subtle-copy">{t("hoursDescription")}</Body1>
                  </div>
                  <Badge appearance="tint">{t("localTime")}</Badge>
                </div>
                <form className="form-stack" onSubmit={(event) => void saveHours(event)}>
                  <div className="hours-grid">
                    {hours.map((day, index) => (
                      <div className="hours-row" key={day.day}>
                        <strong>{dayNames[day.day] ?? day.day}</strong>
                        <Input
                          type="time"
                          aria-label={`${day.day} opening time`}
                          value={day.open}
                          disabled={day.closed}
                          onChange={(_event, value) => setHours((current) => current.map((item, itemIndex) => itemIndex === index
                            ? { ...item, open: value.value }
                            : item))}
                        />
                        <Input
                          type="time"
                          aria-label={`${day.day} closing time`}
                          value={day.close}
                          disabled={day.closed}
                          onChange={(_event, value) => setHours((current) => current.map((item, itemIndex) => itemIndex === index
                            ? { ...item, close: value.value }
                            : item))}
                        />
                        <Switch
                          checked={day.closed}
                          aria-label={t("closedDay", { day: dayNames[day.day] ?? day.day })}
                          onChange={(_event, value) => setHours((current) => current.map((item, itemIndex) => itemIndex === index
                            ? { ...item, closed: value.checked }
                            : item))}
                        />
                      </div>
                    ))}
                  </div>
                  <Button type="submit" appearance="primary" icon={<CheckmarkRegular />} disabled={busy}>
                    {t("saveHours")}
                  </Button>
                </form>
              </Card>

              <Card className="manager-panel">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">{t("deliveryQueue")}</span>
                    <Title2><VehicleTruckRegular /> {t("incomingOrders")}</Title2>
                  </div>
                  <Badge appearance="tint">{t("toFulfill", { count: data.orders.filter((order) => !["delivered", "cancelled"].includes(order.status)).length })}</Badge>
                </div>
                <div className="orders-toolbar">
                  <TabList
                    selectedValue={filter}
                    onTabSelect={(_event, value) => setFilter(String(value.value))}
                    aria-label={t("statusFilter")}
                  >
                    <Tab value="all">{t("allOrders")}</Tab>
                    <Tab value="active">{t("inProgress")}</Tab>
                    <Tab value="complete">{t("completed")}</Tab>
                  </TabList>
                  <Field label={t("findOrder")}>
                    <Input value={search} onChange={(_event, value) => setSearch(value.value)} placeholder={t("searchPlaceholder")} />
                  </Field>
                </div>
                {visibleOrders.length === 0 ? (
                  <Card className="empty-state" appearance="filled-alternative">
                    <Title2>{t("noMatchingOrders")}</Title2>
                    <Body1>{t("tryFilter")}</Body1>
                  </Card>
                ) : (
                  <div className="manager-table-wrap">
                    <Table className="manager-table" aria-label={t("incomingOrders")}>
                      <TableHeader>
                        <TableRow>
                          <TableHeaderCell>{t("tableOrder")}</TableHeaderCell>
                          <TableHeaderCell>{t("customerAddress")}</TableHeaderCell>
                          <TableHeaderCell>{t("tableItems")}</TableHeaderCell>
                          <TableHeaderCell>{t("tableTotal")}</TableHeaderCell>
                          <TableHeaderCell>{t("progress")}</TableHeaderCell>
                          <TableHeaderCell>{t("tableAction")}</TableHeaderCell>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleOrders.map((order) => {
                          const next = nextOrderStatus(order.status);
                          return (
                            <TableRow key={order.id}>
                              <TableCell><strong>#{order.id}</strong></TableCell>
                              <TableCell>
                                <span className="order-meta">
                                  <strong>{order.customer.name}</strong>
                                  <Body1 className="subtle-copy">{order.address.address}, {order.address.city}</Body1>
                                </span>
                              </TableCell>
                              <TableCell>{order.items.reduce((total, item) => total + item.quantity, 0)}</TableCell>
                              <TableCell>${order.total.toFixed(2)}</TableCell>
                              <TableCell>
                                <Badge appearance="tint" color={order.status === "delivered" ? "success" : order.status === "cancelled" ? "danger" : "warning"}>
                                  {orderStatusName[order.status]}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {next ? (
                                  <Button appearance={order.status === "confirmed" ? "primary" : "secondary"} onClick={() => void advanceOrder(order)}>
                                    {nextAction(order.status, nextActionName, t("actionComplete"))}
                                  </Button>
                                ) : <Body1 className="subtle-copy">{order.status === "cancelled" ? t("statusCancelled") : t("actionComplete")}</Body1>}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Card>
            </>
          )}
        </DataState>
      </div>
    </ManagerShell>
  );
}
