"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardPreview,
  Input,
  Tab,
  TabList,
  Text,
  Title2,
} from "@fluentui/react-components";
import {
  AddRegular,
  ClockRegular,
  FoodRegular,
  SearchRegular,
  VehicleTruckRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { Category, Meal, StoreStatus } from "@/api/types";
import { CustomerShell } from "@/components/CustomerShell";
import { DataState } from "@/components/DataState";
import { useApiResource } from "@/lib/useApiResource";
import { useBasket } from "@/context/AppContext";

interface StorefrontData {
  meals: Meal[];
  categories: Category[];
  status: StoreStatus;
}

export default function CustomerMenuPage() {
  const t = useTranslations("Home");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [addedMeal, setAddedMeal] = useState<string | null>(null);
  const { add } = useBasket();
  const { resource, retry } = useApiResource<StorefrontData>("storefront", async () => {
    const [meals, categories, status] = await Promise.all([
      api.listMeals(),
      api.listCategories(),
      api.getStoreStatus(),
    ]);
    return { meals, categories, status };
  });

  const displayedMeals = useMemo(() => {
    if (resource.status !== "data") return [];
    return resource.data.meals.filter((meal) => {
      const inCategory = category === "all" ||
        meal.category.toLowerCase().includes(category.toLowerCase());
      const matchesSearch = `${meal.name} ${meal.description}`.toLowerCase().includes(search.toLowerCase());
      return inCategory && matchesSearch;
    });
  }, [resource, category, search]);

  function addToBasket(meal: Meal) {
    add(meal.id);
    setAddedMeal(meal.id);
    window.setTimeout(() => setAddedMeal(null), 1400);
  }

  return (
    <CustomerShell>
      <div className="page-stack">
        <Card className="hero-card">
          <svg className="hero-mesh" aria-hidden="true" viewBox="0 0 800 400" preserveAspectRatio="none">
            <defs>
              <radialGradient id="hero-warm" cx="0%" cy="0%" r="80%">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity=".55" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="hero-deep" cx="100%" cy="100%" r="80%">
                <stop offset="0%" stopColor="#C2410C" stopOpacity=".55" />
                <stop offset="100%" stopColor="#C2410C" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="800" height="400" fill="url(#hero-warm)" />
            <rect width="800" height="400" fill="url(#hero-deep)" />
          </svg>
          <section className="hero-copy">
            <span className="eyebrow">{t("eyebrow")}</span>
            <h1>{t("title")}</h1>
            <p>{t("description")}</p>
            <div className="hero-actions">
              <NextLink href="#menu">
                <Button appearance="primary" icon={<FoodRegular />}>{t("explore")}</Button>
              </NextLink>
              <NextLink href="/account">
                <Button appearance="secondary" icon={<ClockRegular />}>{t("track")}</Button>
              </NextLink>
              <NextLink href="/account/create">
                <Button appearance="secondary">{t("createAccount")}</Button>
              </NextLink>
            </div>
          </section>
          <div className="hero-visual">
            <img src="/meals/pizza.jpg" alt="Freshly baked garden pizza with roasted vegetables and basil" />
          </div>
        </Card>

        <section className="status-line"         aria-label={t("deliveryStatus")}>
          <Badge
            appearance="filled"
            color={resource.status === "data" && resource.data.status.acceptsOrders ? "success" : "warning"}
          >
            {resource.status === "data" && resource.data.status.acceptsOrders
              ? t("openNow")
              : t("checkStatus")}
          </Badge>
          <span className="status-pill"><VehicleTruckRegular /> {t("deliveryTime")}</span>
          <span className="status-pill"><ClockRegular /> {t("freshToOrder")}</span>
        </section>

        <section className="section-card card-body" aria-label="Delivery information">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t("neighborhoodEyebrow")}</span>
              <Title2>{t("neighborhoodTitle")}</Title2>
            </div>
            <NextLink href="/account">{t("addressLink")}</NextLink>
          </div>
          <Body1 className="subtle-copy">
            {t("addressDescription")}
          </Body1>
        </section>

        <section id="menu" className="menu-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t("menuEyebrow")}</span>
              <Title2>{t("menuTitle")}</Title2>
            </div>
            {resource.status === "data" && (
              <Badge appearance="tint">{t("mealCount", { count: resource.data.meals.length })}</Badge>
            )}
          </div>
          <div className="orders-toolbar">
            <TabList
              className="category-tabs"
              selectedValue={category}
              onTabSelect={(_event, data) => setCategory(String(data.value))}
              aria-label={t("categories")}
            >
              <Tab value="all">{t("allDishes")}</Tab>
              {(resource.status === "data" ? resource.data.categories : []).slice(0, 3).map((item) => (
                <Tab key={item.id} value={item.name}>{item.name}</Tab>
              ))}
            </TabList>
            <Input
              className="search-field"
              contentBefore={<SearchRegular />}
              value={search}
              onChange={(_event, data) => setSearch(data.value)}
              placeholder={t("search")}
              aria-label={t("searchMeals")}
            />
          </div>
          <DataState
            resource={resource}
            retry={retry}
            emptyWhen={(data) => data.meals.length === 0}
            emptyTitle={t("emptyTitle")}
            emptyMessage={t("emptyMessage")}
            emptyAction={<Button appearance="primary" onClick={retry}>{t("refresh")}</Button>}
          >
            {() => displayedMeals.length === 0 ? (
              <Card className="empty-state" appearance="filled-alternative">
                <SearchRegular className="empty-state__icon" aria-hidden="true" />
                <Title2>{t("noMatch")}</Title2>
                <Body1>{t("tryAgain")}</Body1>
                <Button appearance="primary" onClick={() => { setSearch(""); setCategory("all"); }}>
                  {t("showAll")}
                </Button>
              </Card>
            ) : (
              <div className="meal-grid">
                {displayedMeals.map((meal) => (
                  <Card className="meal-card" key={meal.id}>
                    <CardPreview>
                      <NextLink href={`/meals/${meal.slug}`}>
                        <img className="meal-card__image" src={meal.image} alt={meal.name} />
                      </NextLink>
                    </CardPreview>
                    <div className="meal-card__content">
                      <Badge appearance="tint" color="brand">{meal.label}</Badge>
                      <CardHeader
                        header={<NextLink className="meal-card__name" href={`/meals/${meal.slug}`}>{meal.name}</NextLink>}
                        description={<Text className="meal-card__description">{meal.description}</Text>}
                      />
                      <CardFooter className="meal-card__footer">
                        <span className="meal-price">${meal.price.toFixed(2)}</span>
                        <Button
                          appearance="primary"
                          icon={<AddRegular />}
                          onClick={() => addToBasket(meal)}
                          aria-label={t("addMeal", { name: meal.name })}
                        >
                          {addedMeal === meal.id ? t("added") : t("add")}
                        </Button>
                      </CardFooter>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </DataState>
        </section>
      </div>
    </CustomerShell>
  );
}
