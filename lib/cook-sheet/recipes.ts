/**
 * Recipe data for the admin cook sheet.
 *
 * Ported from the old Ops Hub `server.js` (Render). This is the single source
 * of truth for portion weights — edit here and redeploy.
 *
 * Weights are RAW grams per portion. For meat, `cookedWeight` on the recipe is
 * the target cooked weight per portion, used for the "→ Xg cooked" figures.
 */

export type RecipeCategory = 'low' | 'high' | 'breakfast' | 'dessert';

export type StickerColour = 'dark green' | 'light green' | 'pink' | 'n/a';

export interface RecipeIngredient {
  name: string;
  /** Raw grams per portion. */
  raw: number;
  isMeat?: boolean;
  /** Optional target cooked grams per portion, for non-meat ingredients
   * that are also bought/priced dry but shown cooked (e.g. pasta). */
  cookedWeight?: number;
}

export interface RecipeMeat {
  name: string;
  raw: number;
  /** Target cooked grams per portion. */
  cookedWeight: number;
}

export interface Recipe {
  name: string;
  cat: RecipeCategory;
  stickerColour: StickerColour;
  meat: RecipeMeat | null;
  ingredients: RecipeIngredient[];
}

/** Display order for categories on the sheet. */
export const CATEGORY_ORDER: Record<RecipeCategory, number> = {
  low: 0,
  high: 1,
  breakfast: 2,
  dessert: 3,
};

export const CATEGORY_LABEL: Record<RecipeCategory, string> = {
  low: 'Low calorie',
  high: 'High calorie',
  breakfast: 'Breakfast',
  dessert: 'Dessert',
};

export const RECIPES: Recipe[] = [
  {
    // Meat weight confirmed directly (150g raw / 130g cooked per portion).
    // Everything else here is an ESTIMATE, scaled proportionally from the
    // original batch recipe (assumed ~4 portions per batch) rather than a
    // confirmed per-portion weight - adjust these if the real quantities
    // used in the kitchen differ.
    name: 'Turkish Beef Pasta With Garlic Yoghurt',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Lean Ground Beef', raw: 150, cookedWeight: 130 },
    ingredients: [
      { name: 'Lean Ground Beef', raw: 150, isMeat: true },
      { name: 'Farfalle Pasta (dry)', raw: 75 },
      { name: 'White Onion', raw: 63 },
      { name: 'Garlic (minced)', raw: 5 },
      { name: 'Tomato Paste', raw: 19 },
      { name: 'Skyr Fat Free Yoghurt', raw: 115 },
      { name: 'Light Butter', raw: 11 },
      { name: 'Feta', raw: 20 },
      { name: 'Cherry Tomatoes', raw: 30 },
    ],
  },
  {
    name: 'Garlic Herb Cajun Chicken (THIGH)  With Mash And Green Beans',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Thigh (boneless skinless)', raw: 350, cookedWeight: 175 },
    ingredients: [
      { name: 'Chicken Thigh (boneless skinless)', raw: 350, isMeat: true },
      { name: 'White Potato (for mash)', raw: 200 },
      { name: 'Green Beans', raw: 30 },
      { name: 'Skimmed Milk', raw: 40 },
      { name: 'Light Butter', raw: 10 },
      { name: 'Parmigiano Cheese', raw: 8 },
    ],
  },
  {
    name: 'Chicken Alfredo Pasta With Broccoli',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Chicken Breast', raw: 245, cookedWeight: 180 },
    ingredients: [
      { name: 'Chicken Breast', raw: 245, isMeat: true },
      { name: 'Pasta', raw: 210, cookedWeight: 180 },
      { name: 'Broccoli', raw: 20 },
      { name: 'Light Cream Sauce', raw: 30 },
    ],
  },
  {
    name: 'Mexican Chicken Rice Cazuela With Peppers',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 180, cookedWeight: 140 },
    ingredients: [
      { name: 'Chicken Breast', raw: 180, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 80 },
      { name: 'Red Bell Pepper', raw: 30 },
      { name: 'Black Beans', raw: 40 },
      { name: 'Chopped Tomatoes', raw: 50 },
    ],
  },
  {
    name: 'Tandoori Salmon With Mash And Veg',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Salmon Fillet', raw: 150, cookedWeight: 120 },
    ingredients: [
      { name: 'Salmon Fillet', raw: 150, isMeat: true },
      { name: 'White Potato (for mash)', raw: 150 },
      { name: 'Green Beans', raw: 40 },
      { name: 'Broccoli', raw: 35 },
      { name: 'Skimmed Milk', raw: 30 },
    ],
  },
  {
    name: 'Chilli Garlic Chicken With Noodles And Peppers',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Chicken Breast', raw: 229, cookedWeight: 175 },
    ingredients: [
      { name: 'Chicken Breast', raw: 229, isMeat: true },
      { name: 'Noodles (dry)', raw: 80 },
      { name: 'Peppers', raw: 30 },
      { name: 'Light Soy Sauce', raw: 15 },
    ],
  },
  {
    name: 'Marry-Me Salmon',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Salmon Fillet', raw: 130, cookedWeight: 100 },
    ingredients: [
      { name: 'Salmon Fillet', raw: 130, isMeat: true },
      { name: 'Farfalle Pasta (dry)', raw: 75 },
      { name: 'Sun-Dried Tomatoes', raw: 20 },
      { name: 'Single Cream', raw: 40 },
      { name: 'Parmesan Cheese', raw: 10 },
      { name: 'Cherry Tomatoes', raw: 30 },
      { name: 'Chicken Stock / Butter', raw: 15 },
      { name: 'Extra Virgin Olive Oil', raw: 10 },
      { name: 'Garlic, Chilli Flakes, Seasoning', raw: 5 },
      { name: 'Fresh Basil', raw: 5 },
    ],
  },
  {
    name: 'Creamy Cajun Chicken With Rice And Peas',
    cat: 'low',
    stickerColour: 'light green',
    meat: { name: 'Chicken Breast', raw: 195, cookedWeight: 150 },
    ingredients: [
      { name: 'Chicken Breast', raw: 195, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 70 },
      { name: 'Peas', raw: 20 },
      { name: 'Skimmed Milk', raw: 30 },
    ],
  },
  {
    name: 'Jerk Chicken With Rice, Kidney Beans And Carrots',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 200, cookedWeight: 150 },
    ingredients: [
      { name: 'Chicken Breast', raw: 200, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 70 },
      { name: 'Carrots', raw: 30 },
      { name: 'Kidney Beans', raw: 40 },
      { name: 'Coconut Milk', raw: 30 },
      { name: 'Jerk Sauce', raw: 20 },
    ],
  },
  {
    name: 'Smoky Beef With Fried Rice And Peppers',
    cat: 'low',
    stickerColour: 'light green',
    meat: { name: 'Extra Lean Beef Mince', raw: 138, cookedWeight: 115 },
    ingredients: [
      { name: 'Extra Lean Beef Mince', raw: 138, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 55 },
      { name: 'Peppers', raw: 25 },
      { name: 'Broccoli', raw: 20 },
      { name: 'Dark Soy Sauce', raw: 15 },
      { name: 'Sweet Chilli Sauce', raw: 15 },
    ],
  },
  {
    name: 'Sweet Chilli Chicken With Rice Peppers And Green Beans',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Chicken Breast', raw: 240, cookedWeight: 180 },
    ingredients: [
      { name: 'Chicken Breast', raw: 240, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 75 },
      { name: 'Green Beans', raw: 20 },
      { name: 'Peppers', raw: 20 },
    ],
  },
  {
    name: 'Garlic Steak With Sweet Potatoes And Cheese',
    cat: 'low',
    stickerColour: 'light green',
    meat: { name: 'Topside Beef Steak', raw: 270, cookedWeight: 175 },
    ingredients: [
      { name: 'Topside Beef Steak', raw: 270, isMeat: true },
      { name: 'Sweet Potato', raw: 200 },
      { name: 'Light Cheddar Cheese', raw: 10 },
      { name: 'Light Butter', raw: 8 },
    ],
  },
  {
    name: 'Creamy Mushroom Steak With Mashed Potatoes And Broccoli',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Steak Bites', raw: 230, cookedWeight: 130 },
    ingredients: [
      { name: 'Steak Bites', raw: 230, isMeat: true },
      { name: 'White Potato (for mash)', raw: 200 },
      { name: 'Mushrooms', raw: 80 },
      { name: 'Broccoli', raw: 40 },
      { name: 'Single Cream', raw: 40 },
      { name: 'Light Butter', raw: 8 },
    ],
  },
  {
    name: 'Cajun Chicken Pasta With Broccoli',
    cat: 'low',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 205, cookedWeight: 160 },
    ingredients: [
      { name: 'Chicken Breast', raw: 205, isMeat: true },
      { name: 'Penne Pasta', raw: 186, cookedWeight: 160 },
      { name: 'Broccoli', raw: 20 },
      { name: 'Cajun Sauce', raw: 20 },
    ],
  },
  {
    name: 'Chicken Tikka Wrap',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Chicken Tikka', raw: 240, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Tikka', raw: 240, isMeat: true },
      { name: 'XL Tortilla Wrap', raw: 50 },
      { name: 'Salad Mix (Cucumber, Tomatoes, Radish)', raw: 28 },
      { name: 'Light Mayonnaise', raw: 15 },
      { name: 'Sriracha', raw: 6 },
      { name: 'Low Fat Yogurt', raw: 10 },
      { name: 'Peppers & Onions', raw: 15 },
    ],
  },
  {
    name: 'Cheesy Beef Taco Potato Bowl',
    cat: 'low',
    stickerColour: 'light green',
    meat: { name: 'Lean Minced Beef', raw: 155, cookedWeight: 130 },
    ingredients: [
      { name: 'Lean Minced Beef', raw: 155, isMeat: true },
      { name: 'Cubed Potatoes (cooked weight)', raw: 150 },
      { name: 'Chipotle Sauce', raw: 45 },
      { name: 'Pico de Gallo', raw: 165 },
      { name: 'Grated Mozzarella/Low Fat Cheese', raw: 15 },
    ],
  },
  {
    name: 'Chicken Koftas With Mediterranean Rice',
    cat: 'low',
    stickerColour: 'light green',
    meat: { name: 'Chicken Mince (70/30 Breast/Thigh)', raw: 200, cookedWeight: 150 },
    ingredients: [
      { name: 'Chicken Mince (70/30 Breast/Thigh)', raw: 200, isMeat: true },
      { name: 'Laila Gold Basmati Rice (dry)', raw: 51 },
      { name: 'Lemon Juice', raw: 13 },
      { name: 'Garlic Granules', raw: 2 },
      { name: 'Red Onion', raw: 50 },
      { name: 'Red Pepper', raw: 40 },
      { name: 'Courgette', raw: 50 },
      { name: 'Full-Fat Greek Yogurt (10%)', raw: 40 },
      { name: 'Cucumber', raw: 17 },
      { name: 'Feta Cheese', raw: 10 },
      { name: 'Pomegranate Seeds', raw: 10 },
    ],
  },
  {
    name: 'Lebanese Garlic Herb Chicken Bowl',
    cat: 'low',
    stickerColour: 'dark green',
    // Confirmed per-portion weights from spec: 250g raw chicken thigh
    // (boneless, skinless, trimmed) -> 150g cooked. Rice, salad and sauce
    // aren't individually broken down in the spec, so they're each one
    // shopping-list line at the given combined weight — see chat note if
    // itemising them separately is wanted later.
    meat: { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 250, cookedWeight: 150 },
    ingredients: [
      { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 250, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 52, cookedWeight: 150 },
      { name: 'Fresh Salad (Cucumber, Tomato, Lettuce, Red Onion)', raw: 50 },
      { name: 'Spicy Garlic Sauce (Yoghurt, Mayo, Chilli Garlic Sauce, Evaporated Milk, Tomato Paste, Aromatics)', raw: 50 },
    ],
  },
  {
    name: 'Peri Rosa Chicken Rigatoni With Peas',
    cat: 'low',
    stickerColour: 'pink',
    // Portion (Nov 2026): 150g cooked chicken and 150g cooked rigatoni (raw
    // weights scaled from the old 125g/110g cooked yields). Earlier spec for
    // reference: 552 kcal, 48.9g P / 54.1g C / 15.6g F with 125g chicken,
    // 110g cooked rigatoni and 165g sauce (peas included). 10g of the peri peri sauce and
    // 5g of the spices are brushed onto the chicken; the rest goes in the sauce.
    meat: { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 204, cookedWeight: 150 },
    ingredients: [
      { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 204, isMeat: true },
      { name: 'Rigatoni Pasta (dry)', raw: 65, cookedWeight: 150 },
      { name: 'Light Evaporated Milk', raw: 45 },
      { name: 'Light Cream Cheese', raw: 20 },
      { name: 'Peas', raw: 40 },
      { name: "Nando's Peri Peri Sauce (Medium)", raw: 25 },
      { name: 'Dried Spices & Salt', raw: 8 },
      { name: 'Tomato Purée', raw: 15 },
      { name: 'White & Red Onion', raw: 25 },
      { name: 'Red & Green Pepper', raw: 25 },
      { name: 'Fresh Parsley & Coriander', raw: 3 },
      { name: 'Lemon Juice', raw: 4 },
    ],
  },
  {
    // New dish (Nov 2026): 115g cooked chicken thigh, 100g cooked rice, 150g
    // slaw and 25g bang bang sauce = ~525 kcal, 35g P / 40g C / 25g F.
    // Raw weights are scaled from the trimmed chicken thigh yield.
    name: 'Bang Bang Chicken With Rice And Cucumber Slaw',
    cat: 'low',
    stickerColour: 'pink',
    meat: { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 156, cookedWeight: 115 },
    ingredients: [
      { name: 'Chicken Thigh (boneless, skinless, trimmed)', raw: 156, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 38, cookedWeight: 100 },
      { name: 'Cabbage', raw: 55 },
      { name: 'Cucumber', raw: 57 },
      { name: 'Carrot', raw: 15 },
      { name: 'Spring Onion', raw: 7 },
      { name: 'Jalapeño', raw: 3 },
      { name: 'Fresh Coriander', raw: 4 },
      { name: 'Sesame Oil', raw: 3 },
      { name: 'Rice Vinegar', raw: 11 },
      { name: 'Soy Sauce', raw: 12 },
      { name: 'Toasted Sesame Seeds', raw: 2 },
      { name: 'Light Mayonnaise', raw: 11 },
      { name: 'Sriracha', raw: 8 },
      { name: 'Unsweetened Ketchup', raw: 6 },
      { name: 'Lime Juice', raw: 8 },
      { name: 'Dried Spices & Salt', raw: 8 },
    ],
  },
  {
    name: 'Crispy Chickpeas & Hot Honey Halloumi Salad',
    cat: 'low',
    stickerColour: 'pink',
    meat: null,
    ingredients: [
      { name: 'Chickpeas (drained)', raw: 40 },
      { name: 'Halloumi Cheese', raw: 54 },
      { name: 'Honey', raw: 4 },
      { name: 'Spinach', raw: 25 },
      { name: 'Cucumber', raw: 49 },
      { name: 'Red Onion', raw: 5 },
      { name: 'Pomegranate Seeds', raw: 10 },
      { name: 'Extra Virgin Olive Oil', raw: 6 },
      { name: 'Tahini', raw: 3 },
      { name: 'Lemon Juice', raw: 4 },
    ],
  },
  {
    name: 'Honey BBQ Chicken With Mac And Cheese And Broccoli',
    cat: 'high',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 265, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Breast', raw: 265, isMeat: true },
      { name: 'Macaroni (dry)', raw: 90 },
      { name: 'Cheddar Cheese', raw: 30 },
      { name: 'Skimmed Milk', raw: 50 },
      { name: 'Honey BBQ Sauce', raw: 30 },
      { name: 'Broccoli', raw: 30 },
    ],
  },
  {
    name: 'Mongolian Beef Noodles With Peppers',
    cat: 'high',
    stickerColour: 'light green',
    meat: { name: 'Beef Steak (strips)', raw: 195, cookedWeight: 120 },
    ingredients: [
      { name: 'Beef Steak (strips)', raw: 195, isMeat: true },
      { name: 'Noodles', raw: 175, cookedWeight: 150 },
      { name: 'Peppers & Sauce', raw: 30 },
    ],
  },
  {
    name: 'Butter Chicken With Rice And Green Beans',
    cat: 'high',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 240, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Breast', raw: 240, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 85 },
      { name: 'Single Cream', raw: 40 },
      { name: 'Tinned Tomatoes', raw: 60 },
      { name: 'Cashew Nuts', raw: 15 },
      { name: 'Green Beans', raw: 20 },
    ],
  },
  {
    name: 'Garlic Steak With Cheese, Crispy Potatoes And Carrots',
    cat: 'high',
    stickerColour: 'pink',
    meat: { name: 'Beef Steak', raw: 270, cookedWeight: 175 },
    ingredients: [
      { name: 'Beef Steak', raw: 270, isMeat: true },
      { name: 'White Potato (for crispy)', raw: 200 },
      { name: 'Light Cheddar Cheese', raw: 10 },
      { name: 'Carrots', raw: 30 },
      { name: 'Light Butter', raw: 8 },
    ],
  },
  {
    name: 'Peri Peri Chicken (Thigh) With Rice And Red Bell Peppers And Peas',
    cat: 'high',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Thigh (boneless)', raw: 380, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Thigh (boneless)', raw: 380, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 85 },
      { name: 'Red Bell Peppers', raw: 30 },
      { name: 'Peri Peri Sauce', raw: 30 },
    ],
  },
  {
    name: 'Spaghetti With Crispy Meatballs And Green Beans',
    cat: 'high',
    stickerColour: 'pink',
    meat: { name: 'Beef Mince (for meatballs)', raw: 220, cookedWeight: 176 },
    ingredients: [
      { name: 'Beef Mince (for meatballs)', raw: 220, isMeat: true },
      { name: 'Spaghetti', raw: 205, cookedWeight: 176 },
      { name: 'Green Beans', raw: 20 },
      { name: 'Passata/Sauce', raw: 20 },
    ],
  },
  {
    name: 'Honey BBQ Chicken With Garlic Parmesan Potatoes And Broccoli',
    cat: 'high',
    stickerColour: 'light green',
    meat: { name: 'Chicken Breast', raw: 260, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Breast', raw: 260, isMeat: true },
      { name: 'White Potato (for crispy)', raw: 200 },
      { name: 'Parmesan', raw: 15 },
      { name: 'Broccoli', raw: 30 },
      { name: 'Honey BBQ Sauce', raw: 25 },
    ],
  },
  {
    name: 'The Festive Roast Chicken',
    cat: 'high',
    stickerColour: 'dark green',
    // 250g raw chicken per portion (whole spatchcocked chicken, roasted).
    // Potatoes and carrots are estimates worked out from the dish's macros;
    // baby onions, gravy and the chipotle marinade are not weighed yet.
    meat: { name: 'Whole Chicken (Spatchcocked)', raw: 250, cookedWeight: 200 },
    ingredients: [
      { name: 'Whole Chicken (Spatchcocked)', raw: 250, isMeat: true },
      { name: 'White Potato (for crispy)', raw: 200 },
      { name: 'Carrots', raw: 80 },
    ],
  },
  {
    name: 'Mexicano Burrito',
    cat: 'high',
    stickerColour: 'light green',
    meat: { name: 'Beef Mince', raw: 140, cookedWeight: 115 },
    ingredients: [
      { name: 'Beef Mince', raw: 140, isMeat: true },
      { name: 'Wheat Flour Wrap', raw: 60 },
      { name: 'Basmati Rice (dry)', raw: 35 },
      { name: 'Mexican Beans', raw: 75 },
      { name: 'Mixed Salad', raw: 60 },
    ],
  },
  {
    // Per-portion weights from Bukr: chicken thigh 280g raw -> 200g cooked,
    // rice & bean mix 200g, potatoes 25g, peppers 25g, cheese 15g = 465g
    // cooked total.
    name: 'Chicken Burrito Bowl',
    cat: 'high',
    stickerColour: 'pink',
    meat: { name: 'Chicken Thigh (boneless skinless)', raw: 280, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Thigh (boneless skinless)', raw: 280, isMeat: true },
      { name: 'Rice & Bean Mix', raw: 200 },
      { name: 'Potatoes', raw: 25 },
      { name: 'Peppers', raw: 25 },
      { name: 'Cheese', raw: 15 },
    ],
  },
  {
    name: 'One Pan Spinach Chicken And Rice',
    cat: 'high',
    stickerColour: 'dark green',
    meat: { name: 'Chicken Breast', raw: 240, cookedWeight: 200 },
    ingredients: [
      { name: 'Chicken Breast', raw: 240, isMeat: true },
      { name: 'Basmati Rice (dry)', raw: 85 },
      { name: 'Baby Spinach', raw: 80 },
      { name: 'Light Cream Cheese', raw: 20 },
    ],
  },
  {
    name: 'Classic Overnight Oats',
    cat: 'breakfast',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Rolled Oats', raw: 60 },
      { name: 'Full-Fat Greek Yogurt (10%)', raw: 100 },
      { name: 'Unsweetened Almond Milk', raw: 80 },
      { name: 'Chia Seeds', raw: 10 },
      { name: 'Hemp Seeds', raw: 10 },
      { name: 'Mixed Berries', raw: 30 },
      { name: 'Pecan Nuts', raw: 8 },
      { name: 'Peanut Butter', raw: 5 },
      { name: 'Ground Cinnamon', raw: 2 },
      { name: 'Vanilla Extract', raw: 4 },
    ],
  },
  {
    name: 'Raspberry Overnight Oats',
    cat: 'breakfast',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Rolled Oats', raw: 60 },
      { name: 'Full-Fat Greek Yogurt (10%)', raw: 100 },
      { name: 'Unsweetened Almond Milk', raw: 80 },
      { name: 'Chia Seeds', raw: 10 },
      { name: 'Hemp Seeds', raw: 10 },
      { name: 'Raspberries', raw: 30 },
      { name: 'White Chocolate Chips', raw: 5 },
      { name: 'Pecan Nuts', raw: 5 },
      { name: 'Peanut Butter', raw: 5 },
      { name: 'Ground Cinnamon', raw: 2 },
      { name: 'Vanilla Extract', raw: 4 },
    ],
  },
  {
    name: 'Blueberry Overnight Oats',
    cat: 'breakfast',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Rolled Oats', raw: 60 },
      { name: 'Full-Fat Greek Yogurt (10%)', raw: 100 },
      { name: 'Unsweetened Almond Milk', raw: 80 },
      { name: 'Chia Seeds', raw: 10 },
      { name: 'Hemp Seeds', raw: 10 },
      { name: 'Blueberries', raw: 30 },
      { name: 'Pecan Nuts', raw: 5 },
      { name: 'Peanut Butter', raw: 5 },
      { name: 'Ground Cinnamon', raw: 2 },
      { name: 'Vanilla Extract', raw: 4 },
    ],
  },
  {
    name: 'Banana Overnight Oats',
    cat: 'breakfast',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Rolled Oats', raw: 60 },
      { name: 'Full-Fat Greek Yogurt (10%)', raw: 100 },
      { name: 'Unsweetened Almond Milk', raw: 80 },
      { name: 'Chia Seeds', raw: 10 },
      { name: 'Hemp Seeds', raw: 10 },
      { name: 'Banana', raw: 40 },
      { name: 'White Chocolate Chips', raw: 5 },
      { name: 'Milk Chocolate Chips', raw: 5 },
      { name: 'Pecan Nuts', raw: 5 },
      { name: 'Peanut Butter', raw: 5 },
      { name: 'Ground Cinnamon', raw: 2 },
      { name: 'Vanilla Extract', raw: 4 },
    ],
  },
  {
    name: 'Forté Cookie Dough - 2 in each serving',
    cat: 'dessert',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Peanut Butter', raw: 90 },
      { name: 'Vanilla Beef Isolate Protein Powder', raw: 44 },
      { name: 'Ripe Banana', raw: 66 },
    ],
  },
  {
    // The menu item was renamed to this; the entry above still covers older
    // orders that carry the old name.
    name: 'Forté Cookie Dough - 2 per serving (nutrition per cookie)',
    cat: 'dessert',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Peanut Butter', raw: 90 },
      { name: 'Vanilla Beef Isolate Protein Powder', raw: 44 },
      { name: 'Ripe Banana', raw: 66 },
    ],
  },
  {
    name: 'Oreo Protein Cookie Dough',
    cat: 'dessert',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Protein Cookie Dough Base', raw: 150 },
      { name: 'Oreo Pieces', raw: 20 },
    ],
  },
  {
    name: 'Biscoff Protein Cookie Dough',
    cat: 'dessert',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Protein Cookie Dough Base', raw: 150 },
      { name: 'Biscoff', raw: 20 },
    ],
  },
  {
    name: 'Protein Pancakes With Strawberries',
    cat: 'breakfast',
    stickerColour: 'n/a',
    meat: null,
    ingredients: [
      { name: 'Banana', raw: 60 },
      { name: 'Rolled Oats', raw: 30 },
      { name: 'Whey Protein Powder', raw: 20 },
      { name: 'Egg', raw: 28 },
      { name: 'Unsweetened Almond Milk', raw: 50 },
      { name: 'Baking Powder', raw: 2 },
      { name: 'Nutella', raw: 10 },
      { name: 'Strawberries', raw: 30 },
    ],
  },
];

/**
 * Every distinct ingredient name used across all recipes (meat + regular),
 * alphabetised. Used to drive the ingredient-costs admin page so it always
 * matches whatever's actually in the recipes above - no separate list to
 * keep in sync by hand.
 */
export function allIngredientNames(): string[] {
  const names = new Set<string>();
  for (const recipe of RECIPES) {
    if (recipe.meat) names.add(recipe.meat.name);
    for (const ing of recipe.ingredients) names.add(ing.name);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}
