import type { ScheduleCatalog } from "./api";

export const RECIPE_PRESET_KEYS = new Set([
  "run-calc-dough-recipe-presets",
  "run-calc-frontline-recipe-presets",
  "run-calc-cheese-recipe-presets",
]);

const RECIPE_TEMPLATE_LINK_FIELDS: Record<string, { key: string; label: string }[]> = {
  "run-calc-dough-recipe-presets": [{ key: "doughRecipeName", label: "Named dough recipe" }],
  "run-calc-frontline-recipe-presets": [{ key: "frontlineRecipeName", label: "Named sauce recipe" }],
  "run-calc-cheese-recipe-presets": [1, 2, 3, 4].map((slot) => ({
    key: `app${slot}CheeseRecipeName`,
    label: `Cheese applicator ${slot} named recipe`,
  })),
};

export type RecipeTemplateReference = {
  recipeName: string;
  code: string;
  name: string;
  brand: string | null;
  flavor: string | null;
  fieldLabel: string;
};

export function recipeNames(value: unknown): string[] {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.keys(value as Record<string, unknown>)
    : [];
}

export function removedRecipeNames(previousValue: unknown, nextValue: unknown): string[] {
  const nextNames = new Set(recipeNames(nextValue));
  return recipeNames(previousValue).filter((name) => !nextNames.has(name));
}

export function validateRecipeTemplateCatalog(templates: ScheduleCatalog["templates"]): void {
  for (const template of templates) {
    const values = template?.values as unknown;
    if (typeof template?.code !== "string" || typeof template.name !== "string"
      || (template.brand !== null && typeof template.brand !== "string")
      || (template.flavor !== null && typeof template.flavor !== "string")
      || values === null || typeof values !== "object" || Array.isArray(values)) {
      throw new Error("A published run template is incomplete, so recipe links cannot be checked safely.");
    }
  }
}

export function findRecipeTemplateReferences(
  recipePresetKey: string,
  names: readonly string[],
  templates: ScheduleCatalog["templates"],
): RecipeTemplateReference[] {
  validateRecipeTemplateCatalog(templates);
  const nameSet = new Set(names);
  const fields = RECIPE_TEMPLATE_LINK_FIELDS[recipePresetKey] ?? [];
  const references: RecipeTemplateReference[] = [];
  for (const template of templates) {
    const values = template.values as Record<string, unknown>;
    for (const field of fields) {
      const recipeName = values[field.key];
      if (typeof recipeName === "string" && nameSet.has(recipeName)) {
        references.push({
          recipeName,
          code: template.code,
          name: template.name,
          brand: template.brand,
          flavor: template.flavor,
          fieldLabel: field.label,
        });
      }
    }
  }
  return references.sort((left, right) =>
    left.name.localeCompare(right.name, "en-US")
    || left.code.localeCompare(right.code, "en-US")
    || left.fieldLabel.localeCompare(right.fieldLabel, "en-US"));
}

export function describeRecipeTemplateReference(reference: RecipeTemplateReference): string {
  const scope = [reference.brand, reference.flavor].filter(Boolean).join(" / ");
  return `${reference.name} (${reference.code}) — ${reference.fieldLabel} (“${reference.recipeName}”)${scope ? ` · ${scope}` : ""}`;
}
