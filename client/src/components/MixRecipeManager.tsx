import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { MixRecipe, MixRecipeCatalog, MixRecipeCommand } from "../api";
import { detectMixComponentConflicts, resolveMixByOuncesPerPizza, resolveMixByPoundsPerBatch } from "../../../core/mix-batch-scaling.mjs";

type EditorComponent = MixRecipe["components"][number] & { editorKey: string };
type RecipeForm = {
  id: string | null;
  kind: "product" | "prep";
  productId: string;
  name: string;
  notes: string;
  batchSizeLbs: string;
  daysEarly: string;
  enabled: boolean;
  components: EditorComponent[];
};

function blankComponent(editorKey = crypto.randomUUID()): EditorComponent {
  return { editorKey, ingredientProductId: "", ingredientName: "", ouncesPerPizza: "0", referencePoundsPerBatch: null };
}

function blankForm(): RecipeForm {
  return {
    id: null, kind: "product", productId: "", name: "", notes: "", batchSizeLbs: "20", daysEarly: "1", enabled: true,
    components: [blankComponent()],
  };
}

function editForm(recipe: MixRecipe): RecipeForm {
  return {
    id: recipe.id,
    kind: recipe.kind,
    productId: recipe.productId ?? "",
    name: recipe.name,
    notes: recipe.notes,
    batchSizeLbs: recipe.batchSizeLbs,
    daysEarly: String(recipe.daysEarly),
    enabled: recipe.enabled,
    components: recipe.components.map((component) => ({ ...component, editorKey: crypto.randomUUID() })),
  };
}

export function MixRecipeManager({ catalog, disabled, canManage, onCommand }: {
  catalog: MixRecipeCatalog;
  disabled: boolean;
  canManage: boolean;
  onCommand: (command: MixRecipeCommand, expectedRevision: number) => Promise<boolean>;
}) {
  const [form, setForm] = useState<RecipeForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const readOnly = disabled || saving;
  const normalizedQuery = query.trim().toLocaleLowerCase("en-US");
  const visibleRecipes = catalog.recipes.filter((recipe) => !normalizedQuery || [
    recipe.name, recipe.productName ?? "", recipe.notes,
    ...recipe.components.map((component) => component.ingredientName),
  ].some((value) => value.toLocaleLowerCase("en-US").includes(normalizedQuery)));

  function update<Key extends keyof RecipeForm>(key: Key, value: RecipeForm[Key]) {
    setForm((current) => current ? { ...current, [key]: value } : current);
  }

  function updateComponent(editorKey: string, changes: Partial<EditorComponent>) {
    setForm((current) => current ? {
      ...current,
      components: current.components.map((component) => component.editorKey === editorKey ? { ...component, ...changes } : component),
    } : current);
  }

  function toScalingInputs(current: RecipeForm) {
    return {
      batchSizeLbs: Number(current.batchSizeLbs) || 0,
      components: current.components.map((component) => ({
        ingredient: component.ingredientName,
        ouncesPerPizza: Number(component.ouncesPerPizza) || 0,
        referencePoundsPerBatch: component.referencePoundsPerBatch === null ? 0 : Number(component.referencePoundsPerBatch) || 0,
      })),
    };
  }

  function resolveByOuncesPerPizza() {
    setForm((current) => {
      if (!current) return current;
      const { batchSizeLbs, components } = toScalingInputs(current);
      const resolved = resolveMixByOuncesPerPizza(components, batchSizeLbs);
      return {
        ...current,
        components: current.components.map((component, index) => ({
          ...component,
          referencePoundsPerBatch: String(resolved[index]?.referencePoundsPerBatch ?? 0),
        })),
      };
    });
  }

  function resolveByPoundsPerBatch() {
    setForm((current) => {
      if (!current) return current;
      const { batchSizeLbs, components } = toScalingInputs(current);
      const resolved = resolveMixByPoundsPerBatch(components, batchSizeLbs);
      return {
        ...current,
        batchSizeLbs: String(resolved.batchSizeLbs),
        components: current.components.map((component, index) => ({
          ...component,
          ouncesPerPizza: String(resolved.components[index]?.ouncesPerPizza ?? 0),
          referencePoundsPerBatch: String(resolved.components[index]?.referencePoundsPerBatch ?? 0),
        })),
      };
    });
  }

  const batchConflicts = (() => {
    if (!form) return [];
    const { batchSizeLbs, components } = toScalingInputs(form);
    return detectMixComponentConflicts(components, batchSizeLbs);
  })();

  function moveComponent(index: number, direction: -1 | 1) {
    setForm((current) => {
      if (!current) return current;
      const destination = index + direction;
      if (destination < 0 || destination >= current.components.length) return current;
      const components = [...current.components];
      const moving = components[index];
      const displaced = components[destination];
      if (!moving || !displaced) return current;
      components[index] = displaced;
      components[destination] = moving;
      return { ...current, components };
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || readOnly || !canManage) return;
    const daysEarly = Number(form.daysEarly);
    if (!form.name.trim() || !Number.isInteger(daysEarly) || daysEarly < 0 || daysEarly > 365
      || (form.kind === "product" && !form.productId)
      || form.components.some((component) => !component.ingredientProductId)) {
      return;
    }
    const command: MixRecipeCommand = {
      type: "upsert",
      recipe: {
        id: form.id,
        kind: form.kind,
        productId: form.kind === "product" ? form.productId : null,
        name: form.name.trim(),
        notes: form.notes,
        batchSizeLbs: form.batchSizeLbs,
        daysEarly,
        enabled: form.enabled,
        components: form.components.map(({ ingredientProductId, ouncesPerPizza, referencePoundsPerBatch }) => ({
          ingredientProductId, ouncesPerPizza, referencePoundsPerBatch,
        })),
      },
    };
    const revision = form.id ? catalog.recipes.find((recipe) => recipe.id === form.id)?.revision : 0;
    if (revision === undefined) return;
    setSaving(true);
    try { if (await onCommand(command, revision)) setForm(null); }
    finally { setSaving(false); }
  }

  async function changeEnabled(recipe: MixRecipe, enabled: boolean) {
    if (readOnly || !canManage) return;
    const command: MixRecipeCommand = enabled
      ? {
          type: "upsert",
          recipe: {
            id: recipe.id, kind: recipe.kind, productId: recipe.productId, name: recipe.name, notes: recipe.notes,
            batchSizeLbs: recipe.batchSizeLbs, daysEarly: recipe.daysEarly, enabled: true,
            components: recipe.components.map(({ ingredientProductId, ouncesPerPizza, referencePoundsPerBatch }) => ({
              ingredientProductId, ouncesPerPizza, referencePoundsPerBatch,
            })),
          },
        }
      : { type: "disable", mixId: recipe.id };
    setSaving(true);
    try { await onCommand(command, recipe.revision); }
    finally { setSaving(false); }
  }

  return (
    <section className="panel" aria-labelledby="mix-recipes-heading">
      <div className="panel-heading">
        <div><p className="eyebrow">Recipe master data</p><h2 id="mix-recipes-heading" className="mt-1 text-lg font-semibold">Mix recipes</h2></div>
        {canManage ? <button type="button" className="button-primary" disabled={readOnly || form !== null} onClick={() => setForm(blankForm())}><Plus className="h-4 w-4" />New mix recipe</button> : null}
      </div>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">Product mixes attach to one stable product. Prep mixes can contribute across products and runs. Component order is retained; recipe changes affect future derivation, not posted history. Permanent deletion is not supported; disable or re-enable a recipe instead.</p>
      <label className="mt-4 block max-w-xl text-xs font-medium" htmlFor="mix-recipe-search">Search mix recipes
        <input id="mix-recipe-search" className="field mt-1.5" type="search" value={query} disabled={saving}
          placeholder="Recipe, product, note, or ingredient"
          onChange={(event) => setQuery(event.target.value)} />
      </label>

      {form ? (
        <form className="mt-5 rounded-xl border border-amber-500/30 bg-background/40 p-4" onSubmit={(event) => void submit(event)} aria-label={form.id ? "Edit mix recipe" : "New mix recipe"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium" htmlFor="mix-recipe-kind">Mix kind
              <select id="mix-recipe-kind" className="field mt-1.5" value={form.kind} disabled={readOnly || form.id !== null}
                onChange={(event) => setForm((current) => current ? { ...current, kind: event.target.value as RecipeForm["kind"], productId: "" } : current)}>
                <option value="product">Product mix</option><option value="prep">Prep mix</option>
              </select>
            </label>
            <label className="text-xs font-medium" htmlFor="mix-recipe-product">Product {form.kind === "prep" ? "(not used for prep)" : ""}
              <select id="mix-recipe-product" className="field mt-1.5" value={form.productId} disabled={readOnly || form.kind === "prep"} required={form.kind === "product"}
                onChange={(event) => update("productId", event.target.value)}>
                <option value="">Choose product</option>
                {catalog.products.map((product) => <option key={product.productId} value={product.productId}>{product.productName} · {product.productCode}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium" htmlFor="mix-recipe-name">Recipe name
              <input id="mix-recipe-name" className="field mt-1.5" value={form.name} maxLength={120} required disabled={readOnly} onChange={(event) => update("name", event.target.value)} />
            </label>
            <label className="text-xs font-medium" htmlFor="mix-recipe-batch">Batch size (lb)
              <input id="mix-recipe-batch" className="field mt-1.5" type="number" min="0" step="0.000001" inputMode="decimal" value={form.batchSizeLbs} required disabled={readOnly} onChange={(event) => update("batchSizeLbs", event.target.value)} />
            </label>
            <label className="text-xs font-medium" htmlFor="mix-recipe-days">Days early
              <input id="mix-recipe-days" className="field mt-1.5" type="number" min="0" max="365" step="1" value={form.daysEarly} required disabled={readOnly} onChange={(event) => update("daysEarly", event.target.value)} />
            </label>
            <label className="flex min-h-11 items-end gap-3 pb-2 text-xs font-medium" htmlFor="mix-recipe-enabled">
              <input id="mix-recipe-enabled" type="checkbox" className="h-5 w-5 accent-amber-500" checked={form.enabled} disabled={readOnly} onChange={(event) => update("enabled", event.target.checked)} />Enabled for future plans
            </label>
          </div>
          <label className="mt-4 block text-xs font-medium" htmlFor="mix-recipe-notes">Notes
            <textarea id="mix-recipe-notes" className="field mt-1.5 min-h-20 resize-y" value={form.notes} maxLength={2000} disabled={readOnly} onChange={(event) => update("notes", event.target.value)} />
          </label>

          <div className="mt-5 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Ordered components ({form.components.length}/100)</h3>
            <button type="button" className="button-secondary px-3" disabled={readOnly || form.components.length >= 100} onClick={() => setForm((current) => current ? { ...current, components: [...current.components, blankComponent()] } : current)}><Plus className="h-4 w-4" />Add component</button>
          </div>
          <div className="mt-3 space-y-3">
            {form.components.map((component, index) => (
              <div key={component.editorKey} className="rounded-lg border border-border/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted-foreground">Component {index + 1}</span>
                  <div className="flex gap-1">
                    <button type="button" className="button-secondary min-h-9 px-2" aria-label={`Move component ${index + 1} up`} disabled={readOnly || index === 0} onClick={() => moveComponent(index, -1)}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" className="button-secondary min-h-9 px-2" aria-label={`Move component ${index + 1} down`} disabled={readOnly || index === form.components.length - 1} onClick={() => moveComponent(index, 1)}><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" className="button-secondary min-h-9 px-2" aria-label={`Remove component ${index + 1}`} disabled={readOnly || form.components.length === 1} onClick={() => setForm((current) => current ? { ...current, components: current.components.filter((item) => item.editorKey !== component.editorKey) } : current)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(8rem,0.7fr)_minmax(8rem,0.7fr)]">
                  <label className="text-xs font-medium" htmlFor={`ingredient-${component.editorKey}`}>Ingredient product
                    <select id={`ingredient-${component.editorKey}`} className="field mt-1.5" value={component.ingredientProductId} required disabled={readOnly} onChange={(event) => updateComponent(component.editorKey, { ingredientProductId: event.target.value })}>
                      <option value="">Choose ingredient</option>
                      {catalog.products.map((product) => <option key={product.productId} value={product.productId}>{product.productName} · {product.productCode}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-medium" htmlFor={`ounces-${component.editorKey}`}>Ounces/pizza
                    <input id={`ounces-${component.editorKey}`} className="field mt-1.5" type="number" min="0" step="0.000001" inputMode="decimal" value={component.ouncesPerPizza} required disabled={readOnly} onChange={(event) => updateComponent(component.editorKey, { ouncesPerPizza: event.target.value })} />
                  </label>
                  <label className="text-xs font-medium" htmlFor={`reference-${component.editorKey}`}>Reference lb/batch
                    <input id={`reference-${component.editorKey}`} className="field mt-1.5" type="number" min="0" step="0.000001" inputMode="decimal" value={component.referencePoundsPerBatch ?? ""} disabled={readOnly} onChange={(event) => updateComponent(component.editorKey, { referencePoundsPerBatch: event.target.value === "" ? null : event.target.value })} />
                  </label>
                </div>
              </div>
            ))}
          </div>

          {batchConflicts.length > 0 ? (
            <div className="mt-5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3" role="alert">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  {batchConflicts.length === 1
                    ? "1 component has mismatched oz/pizza and lb/batch values"
                    : `${batchConflicts.length} components have mismatched oz/pizza and lb/batch values`}
                </p>
              </div>
              <div className="mt-2 space-y-1.5">
                {batchConflicts.map((conflict) => (
                  <p key={conflict.componentIdx} className="rounded bg-background/50 px-2.5 py-1.5 font-mono text-[11px]">
                    <span className="font-semibold">{conflict.ingredient}</span>{": "}
                    {conflict.ouncesPerPizza} oz/pizza implies{" "}
                    {conflict.expectedReferencePoundsPerBatch.toFixed(2)} lb/batch, but{" "}
                    {conflict.referencePoundsPerBatch} lb/batch is entered.
                  </p>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="button-secondary px-3" disabled={readOnly} onClick={resolveByOuncesPerPizza}>
                  Use oz/pizza → fix all lb/batch values
                </button>
                <button type="button" className="button-secondary px-3" disabled={readOnly} onClick={resolveByPoundsPerBatch}>
                  Use lb/batch → redistribute oz/pizza (and set batch size)
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="button-primary" disabled={readOnly}>{saving ? "Saving…" : form.id ? "Save recipe" : "Create recipe"}</button>
            <button type="button" className="button-secondary" disabled={readOnly} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      ) : null}

      <div className="mt-5 space-y-3">
        {visibleRecipes.map((recipe) => (
          <article key={recipe.id} className="rounded-lg border border-border/60 bg-background/35 p-4" aria-label={`Recipe ${recipe.name}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="text-sm font-semibold">{recipe.name}</h3><p className="mt-1 text-xs text-muted-foreground">{recipe.kind === "product" ? recipe.productName : "Prep mix"} · {recipe.batchSizeLbs} lb batch · {recipe.daysEarly} days early · Revision {recipe.revision}</p></div>
              <span className={`status-pill ${recipe.enabled ? "status-running" : ""}`}>{recipe.enabled ? "Enabled" : "Disabled"}</span>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{recipe.components.map((component) => `${component.ingredientName} ${component.ouncesPerPizza} oz/pizza`).join(" · ")}</p>
            {recipe.notes ? <p className="mt-2 text-xs leading-5">{recipe.notes}</p> : null}
            {canManage ? <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="button-secondary px-3" disabled={readOnly || form !== null} onClick={() => setForm(editForm(recipe))}>Edit</button>
              <button type="button" className="button-secondary px-3" disabled={readOnly || form !== null} onClick={() => void changeEnabled(recipe, !recipe.enabled)}>{recipe.enabled ? "Disable" : "Re-enable"}</button>
            </div> : null}
          </article>
        ))}
        {catalog.recipes.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No mix recipes are configured. An inventory manager can create the first product or prep recipe.</p> : null}
        {catalog.recipes.length > 0 && visibleRecipes.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No mix recipes match the current search.</p> : null}
      </div>
    </section>
  );
}
