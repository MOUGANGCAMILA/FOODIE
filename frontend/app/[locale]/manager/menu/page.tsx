"use client";

import {
  Badge,
  Body1,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Textarea,
  Title2,
} from "@fluentui/react-components";
import {
  AddRegular,
  BoxRegular,
  CameraRegular,
  EditRegular,
  FoodRegular,
} from "@fluentui/react-icons";
import { Link as NextLink } from "@/i18n/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/api";
import type { Category, Meal, MealInput } from "@/api/types";
import { DataState } from "@/components/DataState";
import { AmbientMesh } from "@/components/AmbientMesh";
import { ManagerShell } from "@/components/ManagerShell";
import { useApiResource } from "@/lib/useApiResource";
import { validateMealPhoto } from "@/lib/order";

interface MenuData {
  meals: Meal[];
  categories: Category[];
}

const blankDraft: MealInput = {
  name: "",
  category: "mains",
  description: "",
  price: 0,
  stock: 0,
  published: false,
};

export default function ManagerMenuPage() {
  const t = useTranslations("ManagerMenu");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [draft, setDraft] = useState<MealInput>(blankDraft);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { resource, retry } = useApiResource<MenuData>("manager-menu", async () => {
    const [meals, categories] = await Promise.all([api.listManagerMeals(), api.listCategories()]);
    return { meals, categories };
  });

  function categoryIdFor(name: string): string {
    if (resource.status !== "data") return name;
    return resource.data.categories.find((category) => category.name === name)?.id ?? name;
  }

  function editMeal(meal: Meal) {
    setSelectedId(meal.id);
    setDraft({
      name: meal.name,
      category: categoryIdFor(meal.category),
      description: meal.description,
      price: meal.price,
      stock: meal.stock,
      published: meal.published,
    });
    setFileName("");
    setError(null);
    setNotice(null);
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) {
      setDraft((current) => ({ ...current, image: undefined }));
      setFileName("");
      return;
    }
    const validationError = validateMealPhoto(file);
    if (validationError) {
      setError(validationError);
      event.currentTarget.value = "";
      return;
    }
    setError(null);
    setDraft((current) => ({ ...current, image: file }));
    setFileName(file.name);
  }

  async function saveMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (draft.description.trim().length < 20) {
      setError(t("errorDescription"));
      return;
    }
    if (!selectedId && !draft.image) {
      setError(t("photoRequired"));
      return;
    }
    setBusy(true);
    try {
      await api.saveManagerMeal(draft, selectedId);
      setNotice(selectedId ? t("mealSaved") : t("mealAdded"));
      setDraft(blankDraft);
      setSelectedId(undefined);
      setFileName("");
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("mealSaveError"));
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(meal: Meal) {
    setError(null);
    setNotice(null);
    try {
      await api.saveManagerMeal({
        name: meal.name,
        category: categoryIdFor(meal.category),
        description: meal.description,
        price: meal.price,
        stock: meal.stock,
        published: !meal.published,
      }, meal.id);
      setNotice(t(meal.published ? "pausedNotice" : "publishedNotice", { name: meal.name }));
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("availabilityError"));
    }
  }

  async function updateStock(meal: Meal, stock: number) {
    if (stock < 0 || !Number.isInteger(stock)) return;
    try {
      await api.saveManagerMeal({
        name: meal.name,
        category: categoryIdFor(meal.category),
        description: meal.description,
        price: meal.price,
        stock,
        published: meal.published,
      }, meal.id);
      retry();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("stockError"));
    }
  }

  return (
    <ManagerShell>
      <div className="manager-page">
        <Card className="dashboard-hero manager-list-hero">
          <AmbientMesh id="manager-menu" />
          <div>
            <span className="eyebrow">{t("eyebrow")}</span>
            <h1>{t("title")}</h1>
            <p>{t("description")}</p>
          </div>
          <div className="form-actions">
            <Button
              appearance="primary"
              icon={<AddRegular />}
              onClick={() => {
                setSelectedId(undefined);
                setDraft(blankDraft);
                setFileName("");
                document.getElementById("meal-editor")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {t("addMeal")}
            </Button>
            <NextLink href="/"><Button appearance="secondary">{t("previewStorefront")}</Button></NextLink>
          </div>
        </Card>
        {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
        {notice && <MessageBar intent="success"><MessageBarBody>{notice}</MessageBarBody></MessageBar>}
        <DataState
          resource={resource}
          retry={retry}
          emptyTitle={t("emptyTitle")}
          emptyMessage={t("emptyMessage")}
          emptyAction={<Button appearance="primary" icon={<AddRegular />} onClick={() => document.getElementById("meal-name")?.focus()}>{t("addFirstMeal")}</Button>}
        >
          {(data) => (
            <>
              {data.meals.length === 0 && (
                <Card className="empty-state" appearance="filled-alternative">
                  <BoxRegular className="empty-state__icon" aria-hidden="true" />
                  <Title2>{t("emptyTitle")}</Title2>
                  <Body1 className="subtle-copy">{t("emptyMessage")}</Body1>
                  <Button appearance="primary" icon={<AddRegular />} onClick={() => document.getElementById("meal-name")?.focus()}>
                    {t("addFirstMeal")}
                  </Button>
                </Card>
              )}
              <section className="kpi-grid">
                <article className="kpi-card">
                  <span className="kpi-card__label"><FoodRegular /> {t("publishedMeals")}</span>
                  <strong className="kpi-card__value">{data.meals.filter((meal) => meal.published && meal.stock > 0).length}</strong>
                  <span className="kpi-card__meta">{t("visibleToCustomers")}</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-card__label"><EditRegular /> {t("pausedToday")}</span>
                  <strong className="kpi-card__value">{data.meals.filter((meal) => !meal.published || meal.stock === 0).length}</strong>
                  <span className="kpi-card__meta">{t("pausedMeta")}</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-card__label"><CameraRegular /> {t("menuCategories")}</span>
                  <strong className="kpi-card__value">{data.categories.length}</strong>
                  <span className="kpi-card__meta">{t("categoriesMeta")}</span>
                </article>
              </section>
              <Card className="manager-panel">
                <div className="section-heading">
                  <div>
                    <Title2>{t("publishedMeals")}</Title2>
                    <Body1 className="subtle-copy">{t("changesAppear")}</Body1>
                  </div>
                  <NextLink href="/">{t("previewLiveMenu")}</NextLink>
                </div>
                <div className="manager-table-wrap">
                  <Table className="manager-table" aria-label={t("title")}>
                    <TableHeader>
                      <TableRow>
                        <TableHeaderCell>{t("tableMeal")}</TableHeaderCell>
                        <TableHeaderCell>{t("tableCategory")}</TableHeaderCell>
                        <TableHeaderCell>{t("tablePrice")}</TableHeaderCell>
                        <TableHeaderCell>{t("tablePortions")}</TableHeaderCell>
                        <TableHeaderCell>{t("tableStatus")}</TableHeaderCell>
                        <TableHeaderCell>{t("tableActions")}</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.meals.map((meal) => (
                        <TableRow key={meal.id}>
                          <TableCell>
                            <span className="meal-table-name">
                              <img className="meal-table-photo" src={meal.image} alt="" />
                              <strong>{meal.name}</strong>
                            </span>
                          </TableCell>
                          <TableCell>{meal.category}</TableCell>
                          <TableCell>${meal.price.toFixed(2)}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={0}
                              aria-label={t("portionsAvailable", { name: meal.name })}
                              defaultValue={String(meal.stock)}
                              onBlur={(event) => {
                                const stock = Number(event.currentTarget.value);
                                if (stock !== meal.stock) void updateStock(meal, stock);
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <Badge appearance="tint" color={meal.published && meal.stock > 0 ? "success" : "warning"}>
                              {meal.stock === 0 ? t("soldOutPaused") : meal.published ? t("published") : t("paused")}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="status-action">
                              <Button appearance="subtle" icon={<EditRegular />} onClick={() => editMeal(meal)}>{t("edit")}</Button>
                              <Button
                                appearance="secondary"
                                onClick={() => void togglePublished(meal)}
                                disabled={meal.stock === 0 && !meal.published}
                              >
                                {meal.published ? t("pause") : t("publish")}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
              <Card className="manager-panel" id="meal-editor">
                <div className="section-heading">
                  <div>
                    <Title2>{selectedId ? t("updateMeal") : t("addMeal")}</Title2>
                    <Body1 className="subtle-copy">{t("editorDescription")}</Body1>
                  </div>
                  <Badge appearance="tint">{t("editorBadge")}</Badge>
                </div>
                <form className="menu-editor" onSubmit={(event) => void saveMeal(event)}>
                  <Field label={t("mealName")} required>
                    <Input
                      id="meal-name"
                      value={draft.name}
                      onChange={(_e, data) => setDraft((current) => ({ ...current, name: data.value }))}
                      required
                    />
                  </Field>
                  <Field label={t("priceUsd")} required>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={String(draft.price || "")}
                      onChange={(_e, data) => setDraft((current) => ({ ...current, price: Number(data.value) }))}
                      required
                    />
                  </Field>
                  <Field label={t("category")} required>
                    <Select
                      value={draft.category}
                      onChange={(_e, data) => setDraft((current) => ({ ...current, category: data.value }))}
                    >
                      {data.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </Select>
                  </Field>
                  <Field label={t("portionsField")} required>
                    <Input
                      type="number"
                      min="0"
                      value={String(draft.stock)}
                      onChange={(_e, data) => setDraft((current) => ({ ...current, stock: Number(data.value) }))}
                      required
                    />
                  </Field>
                  <Field label={t("mealPhoto")} className="menu-editor__wide">
                    <input className="file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} />
                    <Body1 className="subtle-copy">{fileName || t("photoHint")}</Body1>
                  </Field>
                  <Field
                    label={t("descriptionIngredients")}
                    className="menu-editor__wide"
                    required
                    validationState={draft.description.trim().length < 20 ? "warning" : "none"}
                    validationMessage={draft.description.trim().length < 20 ? t("descriptionHint") : undefined}
                  >
                    <Textarea
                      value={draft.description}
                      onChange={(_e, data) => setDraft((current) => ({ ...current, description: data.value }))}
                      rows={3}
                      required
                    />
                  </Field>
                  <Field className="menu-editor__wide">
                    <Switch
                      checked={draft.published}
                      onChange={(_event, data) => setDraft((current) => ({ ...current, published: data.checked }))}
                      label={t("publishCustomerMenu")}
                    />
                  </Field>
                  <div className="menu-editor__wide inline-actions">
                    <Button type="submit" appearance="primary" icon={<AddRegular />} disabled={busy}>
                      {busy ? t("saving") : selectedId ? t("saveChanges") : t("publishMeal")}
                    </Button>
                    {selectedId && <Button appearance="secondary" onClick={() => { setSelectedId(undefined); setDraft(blankDraft); }}>{t("cancelEdit")}</Button>}
                    <Checkbox label={t("ingredientConfirmation")} />
                  </div>
                </form>
              </Card>
            </>
          )}
        </DataState>
      </div>
    </ManagerShell>
  );
}
