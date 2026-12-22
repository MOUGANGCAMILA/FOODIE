"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Title2,
} from "@fluentui/react-components";
import {
  ArrowRightRegular,
  LocationRegular,
  PersonRegular,
  ReceiptRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { Address, Customer, FoodieOrder } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { DataState } from "@/components/DataState";
import { useAuth } from "@/context/AppContext";
import { useApiResource } from "@/lib/useApiResource";

interface AccountData {
  addresses: Address[];
  orders: FoodieOrder[];
}

function CustomerLogin() {
  const t = useTranslations("Account");
  const { signInCustomer } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInCustomer(email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("loginError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="form-card">
      <span className="eyebrow">{t("eyebrow")}</span>
      <Title2>{t("title")}</Title2>
      <Body1 className="subtle-copy">{t("description")}</Body1>
      {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
      <form className="form-stack" onSubmit={(event) => void submit(event)}>
        <Field label={t("email")} required>
          <Input type="email" autoComplete="email" value={email} onChange={(_e, data) => setEmail(data.value)} required />
        </Field>
        <Field label={t("password")} required>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(_e, data) => setPassword(data.value)}
            required
          />
        </Field>
        <div className="warning-note">{t("roleNote")}</div>
        <Button type="submit" appearance="primary" icon={<PersonRegular />} disabled={busy}>
          {busy ? t("signingIn") : t("signIn")}
        </Button>
      </form>
      <div className="form-actions">
        <NextLink href="/account/create">
          <Button appearance="secondary" icon={<ArrowRightRegular />}>{t("createAccount")}</Button>
        </NextLink>
        <NextLink href="/account/forgot-password">{t("forgotPassword")}</NextLink>
        <NextLink href="/">Explore the menu</NextLink>
      </div>
    </Card>
  );
}

function AccountOverview({ customer }: { customer: Customer }) {
  const t = useTranslations("Account");
  const [addressLabel, setAddressLabel] = useState("Home");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState(customer.phone);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const { signOutCustomer } = useAuth();
  const { resource, retry } = useApiResource<AccountData>(`account-${customer.id}`, async () => {
    const [addresses, orders] = await Promise.all([api.listAddresses(), api.listCustomerOrders()]);
    return { addresses, orders };
  });

  async function saveDeliveryAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      await api.saveAddress({ label: addressLabel, address, city, phone, deliveryNotes: notes });
      setAddress("");
      setCity("");
      setNotes("");
      setSaved(true);
      retry();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : t("addressError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Your FOODIE account</span>
          <h1>{t("welcome", { name: customer.name.split(" ")[0] })}</h1>
          <p>{t("accountDescription")}</p>
        </div>
        <Button appearance="subtle" onClick={() => void signOutCustomer()}>{t("signOut")}</Button>
      </div>
      <section className="account-layout">
        <Card className="section-card card-body">
          <div className="section-heading">
            <h2><LocationRegular /> {t("addresses")}</h2>
          </div>
          <DataState
            resource={resource}
            retry={retry}
            emptyWhen={(data) => data.addresses.length === 0}
            emptyTitle={t("firstAddress")}
            emptyMessage={t("addressEmpty")}
          >
            {(data) => (
              <div>
                {data.addresses.map((item) => (
                  <Card className="basket-line" key={item.id}>
                    <LocationRegular />
                    <div className="basket-line__main">
                      <strong>{item.label}</strong>
                      <p className="subtle-copy">{item.address}, {item.city}</p>
                    </div>
                    <Badge appearance="tint">{t("saved")}</Badge>
                  </Card>
                ))}
              </div>
            )}
          </DataState>
          <form className="form-stack" onSubmit={(event) => void saveDeliveryAddress(event)}>
            <Title2>{t("addAddress")}</Title2>
            {formError && <MessageBar intent="error"><MessageBarBody>{formError}</MessageBarBody></MessageBar>}
            {saved && <MessageBar intent="success"><MessageBarBody>{t("addressSaved")}</MessageBarBody></MessageBar>}
            <Field label={t("addressLabel")} required>
              <Input value={addressLabel} onChange={(_e, data) => setAddressLabel(data.value)} required />
            </Field>
            <Field label={t("streetAddress")} required>
              <Input autoComplete="street-address" value={address} onChange={(_e, data) => setAddress(data.value)} required />
            </Field>
            <div className="two-fields">
              <Field label={t("city")} required>
                <Input autoComplete="address-level2" value={city} onChange={(_e, data) => setCity(data.value)} required />
              </Field>
              <Field label={t("phone")} required>
                <Input type="tel" autoComplete="tel" value={phone} onChange={(_e, data) => setPhone(data.value)} required />
              </Field>
            </div>
            <Field label={t("deliveryNotes")}>
              <Input value={notes} onChange={(_e, data) => setNotes(data.value)} placeholder={t("deliveryNotesPlaceholder")} />
            </Field>
            <div className="warning-note">{t("addressPrivacy")}</div>
            <Button appearance="primary" type="submit" disabled={busy}>{t("saveAddress")}</Button>
          </form>
        </Card>

        <Card className="section-card card-body">
          <div className="section-heading">
            <h2><ReceiptRegular /> {t("orders")}</h2>
            <NextLink href="/checkout">{t("startOrder")}</NextLink>
          </div>
          <DataState
            resource={resource}
            retry={retry}
            emptyWhen={(data) => data.orders.length === 0}
            emptyTitle={t("noOrders")}
            emptyMessage={t("noOrdersDescription")}
            emptyAction={<NextLink href="/"><Button appearance="primary">{t("browse")}</Button></NextLink>}
          >
            {(data) => (
              <div className="page-stack">
                {data.orders.map((order) => (
                  <Card className="section-card card-body" key={order.id}>
                    <CardHeader
                      header={<strong>#{order.id}</strong>}
                      description={`${order.items.length} · $${order.total.toFixed(2)}`}
                      action={<Badge appearance="tint" color="warning" className="status-label">{order.status}</Badge>}
                    />
                    <Body1 className="subtle-copy">{new Date(order.createdAt).toLocaleDateString()}</Body1>
                    <NextLink href={`/account/orders/${order.id}`}>{t("followDelivery")}</NextLink>
                  </Card>
                ))}
              </div>
            )}
          </DataState>
        </Card>
      </section>
    </div>
  );
}

export default function CustomerAccountPage() {
  const t = useTranslations("Account");
  const { customer, ready } = useAuth();
  return (
    <CustomerShell>
      {!ready ? (
        <Card className="state-card"><Body1>{t("loading")}</Body1></Card>
      ) : customer ? (
        <AccountOverview customer={customer} />
      ) : (
        <div className="auth-frame"><CustomerLogin /></div>
      )}
    </CustomerShell>
  );
}
