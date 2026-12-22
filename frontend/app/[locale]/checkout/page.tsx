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
  Radio,
  RadioGroup,
  Title2,
} from "@fluentui/react-components";
import {
  AddRegular,
  ArrowRightRegular,
  DeleteRegular,
  LocationRegular,
  MoneyRegular,
  ShoppingBagRegular,
  SubtractRegular,
} from "@fluentui/react-icons";
import { Link as NextLink, useRouter } from "@/i18n/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { Address, Meal, StoreStatus } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { DataState } from "@/components/DataState";
import { useAuth, useBasket } from "@/context/AppContext";
import { calculateOrderTotals } from "@/lib/order";
import { useApiResource } from "@/lib/useApiResource";

interface CheckoutData {
  meals: Meal[];
  addresses: Address[];
  store: StoreStatus;
}

export default function CheckoutPage() {
  const t = useTranslations("Checkout");
  const { customer, ready } = useAuth();
  const { items, setQuantity, clear } = useBasket();
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { resource, retry } = useApiResource<CheckoutData>("checkout", async () => {
    const [meals, addresses, store] = await Promise.all([
      api.listMeals(),
      api.listAddresses(),
      api.getStoreStatus(),
    ]);
    return { meals, addresses, store };
  });

  const lineItems = useMemo(() => {
    if (resource.status !== "data") return [];
    return items.flatMap((line) => {
      const meal = resource.data.meals.find((candidate) => candidate.id === line.mealId);
      return meal ? [{ ...line, meal }] : [];
    });
  }, [items, resource]);
  const totals = calculateOrderTotals(lineItems.map((item) => ({
    quantity: item.quantity,
    unitPrice: item.meal.price,
  })));

  useEffect(() => {
    if (resource.status !== "data" || !resource.data.addresses[0]) return;
    const saved = resource.data.addresses[0];
    setAddress((current) => current || saved.address);
    setCity((current) => current || saved.city);
    setPhone((current) => current || saved.phone);
    setNotes((current) => current || saved.deliveryNotes);
  }, [resource]);

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!customer) {
      setError(t("signInFirst"));
      return;
    }
    if (!items.length || lineItems.length !== items.length) {
      setError(t("unavailableBasket"));
      return;
    }
    if (resource.status !== "data" || !resource.data.store.acceptsOrders) {
      setError(t("notAccepting"));
      return;
    }
    setBusy(true);
    try {
      const order = await api.createOrder({
        items: lineItems.map((item) => ({ mealId: item.mealId, quantity: item.quantity })),
        address: { label: "Delivery", address, city, phone, deliveryNotes: notes },
        paymentMethod: "cash_on_delivery",
        notes,
      });
      clear();
      router.push(`/account/orders/${order.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("orderError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CustomerShell>
      <div className="page-stack">
        <div className="page-heading">
          <div>
            <span className="eyebrow">{t("eyebrow")}</span>
            <h1>{t("title")}</h1>
            <p>{t("description")}</p>
          </div>
          <Badge appearance="tint" color="success">{t("deliveryEstimate")}</Badge>
        </div>
        {!ready ? (
          <Card className="state-card"><Body1>{t("loading")}</Body1></Card>
        ) : !customer ? (
          <Card className="section-card card-body">
            <Title2>{t("signInTitle")}</Title2>
            <Body1 className="subtle-copy">{t("signInDescription")}</Body1>
            <NextLink href="/account"><Button appearance="primary">{t("signIn")}</Button></NextLink>
          </Card>
        ) : (
          <DataState
            resource={resource}
            retry={retry}
            emptyWhen={(data) => items.length === 0 || data.meals.length === 0}
            emptyTitle={t("emptyTitle")}
            emptyMessage={t("emptyMessage")}
            emptyAction={<NextLink href="/"><Button appearance="primary">{t("explore")}</Button></NextLink>}
          >
            {(data) => (
              <form className="checkout-layout" onSubmit={(event) => void placeOrder(event)}>
                <section className="page-stack">
                  <Card className="section-card card-body">
                    <div className="section-heading">
                      <h2><LocationRegular /> {t("deliveryDetails")}</h2>
                      <Badge appearance="tint">{t("step")}</Badge>
                    </div>
                    {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
                    <div className="form-stack">
                      <Field label={t("address")} required>
                        <Input autoComplete="street-address" value={address} onChange={(_e, value) => setAddress(value.value)} required />
                      </Field>
                      <div className="two-fields">
                        <Field label={t("city")} required>
                          <Input autoComplete="address-level2" value={city} onChange={(_e, value) => setCity(value.value)} required />
                        </Field>
                        <Field label={t("phone")} required>
                          <Input type="tel" autoComplete="tel" value={phone} onChange={(_e, value) => setPhone(value.value)} required />
                        </Field>
                      </div>
                      <Field
                        label={t("deliveryNotes")}
                        validationState="warning"
                        validationMessage={t("deliveryNotesHint")}
                      >
                        <Input
                          value={notes}
                          onChange={(_e, value) => setNotes(value.value)}
                          placeholder={t("deliveryNotesPlaceholder")}
                        />
                      </Field>
                    </div>
                  </Card>
                  <Card className="section-card card-body">
                    <div className="section-heading">
                      <h2><MoneyRegular /> {t("payment")}</h2>
                      <Badge appearance="tint">{t("courierPayment")}</Badge>
                    </div>
                    <RadioGroup value="cash_on_delivery" aria-label={t("paymentMethod")}>
                      <Radio value="cash_on_delivery" label={t("cashOnDelivery")} />
                    </RadioGroup>
                    <Body1 className="subtle-copy">{t("cashDescription")}</Body1>
                  </Card>
                  <div className="warning-note">{t("confirmDetails")}</div>
                  <Button
                    appearance="primary"
                    type="submit"
                    icon={<ArrowRightRegular />}
                    disabled={busy || !data.store.acceptsOrders}
                  >
                    {busy ? t("placing") : t("placeOrderTotal", { total: totals.total.toFixed(2) })}
                  </Button>
                  {!data.store.acceptsOrders && (
                    <MessageBar intent="warning"><MessageBarBody>{data.store.pauseReason || t("notAccepting")}</MessageBarBody></MessageBar>
                  )}
                  {data.addresses.length > 0 && <Body1 className="subtle-copy">{t("signedInAs", { email: customer.email })}</Body1>}
                </section>
                <aside className="checkout-summary">
                  <Card className="section-card card-body">
                    <div className="section-heading">
                      <h2><ShoppingBagRegular /> {t("yourOrder")}</h2>
                      <Badge appearance="tint">{t("itemCount", { count: items.reduce((sum, item) => sum + item.quantity, 0) })}</Badge>
                    </div>
                    {lineItems.map(({ meal, quantity }) => (
                      <div className="basket-line" key={meal.id}>
                        <img className="basket-line__image" src={meal.image} alt={meal.name} />
                        <div className="basket-line__main">
                          <strong>{meal.name}</strong>
                          <Body1 className="subtle-copy">{t("each", { price: meal.price.toFixed(2) })}</Body1>
                        </div>
                        <div className="basket-line__controls">
                          <Button
                            appearance="subtle"
                            icon={<SubtractRegular />}
                            aria-label={t("removeOne", { name: meal.name })}
                            onClick={() => setQuantity(meal.id, quantity - 1)}
                          />
                          <span>{quantity}</span>
                          <Button
                            appearance="subtle"
                            icon={<AddRegular />}
                            aria-label={t("addOne", { name: meal.name })}
                            onClick={() => setQuantity(meal.id, quantity + 1)}
                          />
                          <Button
                            appearance="subtle"
                            icon={<DeleteRegular />}
                            aria-label={t("removeMeal", { name: meal.name })}
                            onClick={() => setQuantity(meal.id, 0)}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="totals">
                      <div className="total-row"><span>{t("subtotal")}</span><strong>${totals.subtotal.toFixed(2)}</strong></div>
                      <div className="total-row"><span>{t("delivery")}</span><strong>${totals.deliveryFee.toFixed(2)}</strong></div>
                      <div className="total-row total-row--grand"><span>{t("total")}</span><strong>${totals.total.toFixed(2)}</strong></div>
                    </div>
                  </Card>
                </aside>
              </form>
            )}
          </DataState>
        )}
      </div>
    </CustomerShell>
  );
}
