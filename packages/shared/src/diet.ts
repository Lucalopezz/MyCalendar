import { z } from 'zod';
import { TimeStringSchema } from './calendar.js';

export const NutrientsSchema = z.object({
  kcal: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
});
export type Nutrients = z.infer<typeof NutrientsSchema>;

export const FoodSourceSchema = z.enum(['taco', 'custom']);
export type FoodSource = z.infer<typeof FoodSourceSchema>;

export const FoodSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  category: z.string().default('Personalizado'),
  source: FoodSourceSchema,
  tacoId: z.number().int().nullable().default(null),
  kcal: z.number().min(0),
  proteinG: z.number().min(0),
  carbsG: z.number().min(0),
  fatG: z.number().min(0),
  fiberG: z.number().min(0).default(0),
  sodiumMg: z.number().min(0).default(0),
  servingSizeG: z.number().positive().default(100),
  servingLabel: z.string().default('100g'),
  notes: z.string().default(''),
});
export type Food = z.infer<typeof FoodSchema>;

export const CreateFoodSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().optional().default('Personalizado'),
  kcal: z.number().min(0),
  proteinG: z.number().min(0),
  carbsG: z.number().min(0),
  fatG: z.number().min(0),
  fiberG: z.number().min(0).optional().default(0),
  sodiumMg: z.number().min(0).optional().default(0),
  servingSizeG: z.number().positive().optional().default(100),
  servingLabel: z.string().optional().default('100g'),
  notes: z.string().optional().default(''),
});
export type CreateFoodInput = z.input<typeof CreateFoodSchema>;

export const UpdateFoodSchema = CreateFoodSchema.partial();
export type UpdateFoodInput = z.input<typeof UpdateFoodSchema>;

export const RecipeIngredientInputSchema = z.object({
  foodId: z.string().min(1),
  grams: z.number().positive(),
});
export type RecipeIngredientInput = z.infer<typeof RecipeIngredientInputSchema>;

export const RecipeIngredientSchema = z.object({
  id: z.string().min(1),
  foodId: z.string().min(1),
  foodName: z.string(),
  grams: z.number().positive(),
  nutrients: NutrientsSchema,
});
export type RecipeIngredient = z.infer<typeof RecipeIngredientSchema>;

export const RecipeSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  category: z.string().default('Marmita / Receita'),
  servings: z.number().positive().default(1),
  notes: z.string().default(''),
  ingredients: z.array(RecipeIngredientSchema),
  totalGrams: z.number(),
  totals: NutrientsSchema,
  perServing: NutrientsSchema,
  per100g: NutrientsSchema,
});
export type Recipe = z.infer<typeof RecipeSchema>;

export const CreateRecipeSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().optional().default('Marmita / Receita'),
  servings: z.number().positive().optional().default(1),
  notes: z.string().optional().default(''),
  ingredients: z.array(RecipeIngredientInputSchema).min(1),
});
export type CreateRecipeInput = z.input<typeof CreateRecipeSchema>;

export const UpdateRecipeSchema = CreateRecipeSchema.partial();
export type UpdateRecipeInput = z.input<typeof UpdateRecipeSchema>;

export const NutritionGoalsSchema = z.object({
  bodyWeightKg: z.number().positive().default(75),
  targetKcal: z.number().positive().default(2200),
  proteinPerKg: z.number().min(0).default(2.0),
  carbsPerKg: z.number().min(0).default(3.0),
  fatPerKg: z.number().min(0).default(0.8),
  fiberG: z.number().min(0).default(30),
  targetProteinG: z.number().optional(),
  targetCarbsG: z.number().optional(),
  targetFatG: z.number().optional(),
});
export type NutritionGoals = z.infer<typeof NutritionGoalsSchema>;

export const UpdateNutritionGoalsSchema = z.object({
  bodyWeightKg: z.number().positive().optional(),
  targetKcal: z.number().positive().optional(),
  proteinPerKg: z.number().min(0).optional(),
  carbsPerKg: z.number().min(0).optional(),
  fatPerKg: z.number().min(0).optional(),
  fiberG: z.number().min(0).optional(),
});
export type UpdateNutritionGoalsInput = z.infer<typeof UpdateNutritionGoalsSchema>;

export const DietGoalTypeSchema = z.enum(['cutting', 'reverse', 'maintenance', 'bulking', 'custom']);
export type DietGoalType = z.infer<typeof DietGoalTypeSchema>;

export const DietMealItemSchema = z.object({
  id: z.string().min(1),
  itemType: z.enum(['food', 'recipe']),
  foodId: z.string().nullable().default(null),
  recipeId: z.string().nullable().default(null),
  grams: z.number().positive(),
  servings: z.number().positive().nullable().default(null),
  notes: z.string().default(''),
  sortOrder: z.number().int().default(0),
  label: z.string(),
  nutrients: NutrientsSchema,
});
export type DietMealItem = z.infer<typeof DietMealItemSchema>;

export const UpsertDietMealItemSchema = z.object({
  id: z.string().min(1).optional(),
  itemType: z.enum(['food', 'recipe']),
  foodId: z.string().nullable().optional().default(null),
  recipeId: z.string().nullable().optional().default(null),
  grams: z.number().positive().optional(),
  servings: z.number().positive().nullable().optional().default(null),
  notes: z.string().optional().default(''),
  sortOrder: z.number().int().optional(),
});
export type UpsertDietMealItemInput = z.input<typeof UpsertDietMealItemSchema>;

export const DietMealAlternativeSchema = z.object({
  id: z.string().min(1),
  mealId: z.string().min(1),
  name: z.string().trim().min(1),
  notes: z.string().default(''),
  sortOrder: z.number().int().default(0),
  items: z.array(DietMealItemSchema),
  totals: NutrientsSchema,
  deltaFromPrimary: NutrientsSchema,
});
export type DietMealAlternative = z.infer<typeof DietMealAlternativeSchema>;

export const UpsertDietMealAlternativeSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  notes: z.string().optional().default(''),
  sortOrder: z.number().int().optional(),
  items: z.array(UpsertDietMealItemSchema).optional().default([]),
});
export type UpsertDietMealAlternativeInput = z.input<typeof UpsertDietMealAlternativeSchema>;

export const DietMealSchema = z.object({
  id: z.string().min(1),
  templateId: z.string().min(1),
  name: z.string().trim().min(1),
  suggestedTime: z.string().nullable().default(null),
  notes: z.string().default(''),
  sortOrder: z.number().int().default(0),
  items: z.array(DietMealItemSchema),
  totals: NutrientsSchema,
  alternatives: z.array(DietMealAlternativeSchema).default([]),
});
export type DietMeal = z.infer<typeof DietMealSchema>;

export const UpsertDietMealSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  suggestedTime: TimeStringSchema.nullable().optional().default(null),
  notes: z.string().optional().default(''),
  sortOrder: z.number().int().optional(),
  items: z.array(UpsertDietMealItemSchema).optional().default([]),
  alternatives: z.array(UpsertDietMealAlternativeSchema).optional(),
});
export type UpsertDietMealInput = z.input<typeof UpsertDietMealSchema>;

export const DietPerKgSchema = z.object({
  kcal: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
});
export type DietPerKg = z.infer<typeof DietPerKgSchema>;

export const DietTemplateRevisionSchema = z.object({
  id: z.string().min(1),
  templateId: z.string().min(1),
  versionNumber: z.number().int().min(1),
  label: z.string().trim().min(1),
  notes: z.string().default(''),
  totals: NutrientsSchema,
  perKg: DietPerKgSchema,
  deltaFromPrevious: NutrientsSchema.nullable().default(null),
  meals: z.array(DietMealSchema),
  createdAt: z.string(),
});
export type DietTemplateRevision = z.infer<typeof DietTemplateRevisionSchema>;

export const CreateDietProgressionSchema = z.object({
  label: z.string().trim().min(1),
  notes: z.string().optional().default(''),
  initialBaselineLabel: z.string().trim().min(1).optional(),
  meals: z.array(UpsertDietMealSchema).optional(),
});
export type CreateDietProgressionInput = z.input<typeof CreateDietProgressionSchema>;

export const RestoreDietRevisionSchema = z.object({
  label: z.string().trim().min(1).optional(),
  notes: z.string().optional().default(''),
});
export type RestoreDietRevisionInput = z.input<typeof RestoreDietRevisionSchema>;

export const DietFolderSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  sortOrder: z.number().int().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DietFolder = z.infer<typeof DietFolderSchema>;

export const CreateDietFolderSchema = z.object({
  name: z.string().trim().min(1),
});
export type CreateDietFolderInput = z.input<typeof CreateDietFolderSchema>;

export const UpdateDietFolderSchema = z.object({
  name: z.string().trim().min(1).optional(),
  sortOrder: z.number().int().optional(),
});
export type UpdateDietFolderInput = z.input<typeof UpdateDietFolderSchema>;

export const DietTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  subtitle: z.string().default(''),
  goalType: DietGoalTypeSchema.default('custom'),
  color: z.string().default('#e67c00'),
  active: z.boolean().default(false),
  visible: z.boolean().default(true),
  notes: z.string().default(''),
  currentStageLabel: z.string().default(''),
  activeRevisionId: z.string().nullable().default(null),
  folderId: z.string().nullable().default(null),
  meals: z.array(DietMealSchema),
  totals: NutrientsSchema,
  perKg: DietPerKgSchema,
  revisions: z.array(DietTemplateRevisionSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DietTemplate = z.infer<typeof DietTemplateSchema>;

export const CreateDietTemplateSchema = z.object({
  name: z.string().trim().min(1),
  subtitle: z.string().optional().default(''),
  goalType: DietGoalTypeSchema.optional().default('custom'),
  color: z.string().optional().default('#e67c00'),
  active: z.boolean().optional().default(false),
  visible: z.boolean().optional().default(true),
  notes: z.string().optional().default(''),
  currentStageLabel: z.string().optional().default(''),
  folderId: z.string().nullable().optional().default(null),
  meals: z.array(UpsertDietMealSchema).optional().default([]),
});
export type CreateDietTemplateInput = z.input<typeof CreateDietTemplateSchema>;

export const UpdateDietTemplateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().optional(),
  goalType: DietGoalTypeSchema.optional(),
  color: z.string().optional(),
  active: z.boolean().optional(),
  visible: z.boolean().optional(),
  notes: z.string().optional(),
  currentStageLabel: z.string().optional(),
  activeRevisionId: z.string().nullable().optional(),
  folderId: z.string().nullable().optional(),
  meals: z.array(UpsertDietMealSchema).optional(),
});
export type UpdateDietTemplateInput = z.input<typeof UpdateDietTemplateSchema>;

export interface FoodSearchOptions {
  query?: string;
  category?: string;
  source?: FoodSource;
  limit?: number;
}
