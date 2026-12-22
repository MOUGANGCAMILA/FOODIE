"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  Field,
  Input,
  Title2,
} from "@fluentui/react-components";
import {
  AddRegular,
  ArrowLeftRegular,
  CartRegular,
  ClockRegular,
} from "@fluentui/react-icons";
import { Link as NextLink, useRouter } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { Meal } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { DataState } from "@/components/DataState";
import { useApiResource } from "@/lib/useApiResource";
import { useBasket } from "@/context/AppContext";

export default function MealDetailPage() {
  const t = useTranslations("MealDetail");
  const { slug } = useParams<{ slug: string }>();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useBasket();
  const router = useRouter();
  const { resource, retry } = useApiResource<Meal | null>(
    `meal-${slug}`,
    () => api.getMeal(slug),
  );

  return (
    <CustomerShell>
      <div className="page-stack">
        <NextLink href="/" className="inline-actions"><ArrowLeftRegular /> {t("back")}</NextLink>
        <DataState
          resource={resource}
          retry={retry}
          emptyTitle={t("unavailableTitle")}
          emptyMessage={t("unavailableMessage")}
          emptyAction={<NextLink href="/"><Button appearance="primary">{t("browse")}</Button></NextLink>}
        >
          {(meal) => {
            if (!meal) {
              return (
                <Card className="empty-state">
                  <Title2>{t("mealUnavailable")}</Title2>
                  <NextLink href="/"><Button appearance="primary">{t("browse")}</Button></NextLink>
                </Card>
              );
            }
            const available = meal.published && meal.stock > 0;
            return (
              <section className="meal-detail-layout">
                <img className="meal-detail-photo" src={meal.image} alt={t("freshlyPrepared", { name: meal.name })} />
                <div className="detail-content">
                  <Badge appearance="tint" color={available ? "success" : "warning"}>
                    {available ? t("available") : t("temporarilyUnavailable")}
                  </Badge>
                  <span className="eyebrow">{meal.category} · {meal.label}</span>
                  <h1>{meal.name}</h1>
                  <Body1>{meal.description}</Body1>
                  <div className="detail-price-row">
                    <span>{t("price")}</span>
                    <strong className="detail-price">${meal.price.toFixed(2)}</strong>
                  </div>
                  <div className="detail-price-row">
                    <span className="inline-actions"><ClockRegular /> {t("preparation")}</span>
                    <strong>{t("minutes", { from: meal.prepMinutes, to: meal.prepMinutes + 8 })}</strong>
                  </div>
                  <Card className="detail-notes">
                    <strong>{t("madeForYou")}</strong>
                    <p className="subtle-copy">{t("ingredients", { ingredients: meal.ingredients.join(", ") })}</p>
                  </Card>
                  <Field label={t("quantity")}>
                    <Input
                      type="number"
                      min={1}
                      max={Math.max(meal.stock, 1)}
                      value={String(quantity)}
                      onChange={(_event, data) => setQuantity(Math.max(1, Number(data.value) || 1))}
                    />
                  </Field>
                  <div className="form-actions">
                    <Button
                      appearance="primary"
                      icon={<CartRegular />}
                      disabled={!available}
                      onClick={() => {
                        add(meal.id, quantity);
                        setAdded(true);
                      }}
                    >
                      {added ? t("added") : t("addToBasket", { total: (meal.price * quantity).toFixed(2) })}
                    </Button>
                    {added && (
                      <Button appearance="secondary" onClick={() => router.push("/checkout")}>
                        {t("reviewBasket")}
                      </Button>
                    )}
                  </div>
                  <NextLink href="/">{t("continue")}</NextLink>
                </div>
              </section>
            );
          }}
        </DataState>
      </div>
    </CustomerShell>
  );
}
