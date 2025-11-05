// controllers/recipesController.js
const db = require('../db');

// Helper to get recipe with ingredients
async function fetchRecipeById(id) {
  const recipeQ = `
    SELECT r.*, u.username AS author, c.name AS category
    FROM recipes r
    LEFT JOIN users u ON r.user_id = u.id
    LEFT JOIN categories c ON r.category_id = c.id
    WHERE r.id = $1
  `;
  const { rows } = await db.query(recipeQ, [id]);
  if (!rows[0]) return null;
  const recipe = rows[0];

  const ingQ = `
    SELECT i.id, i.name, ri.amount
    FROM recipe_ingredients ri
    JOIN ingredients i ON ri.ingredient_id = i.id
    WHERE ri.recipe_id = $1
  `;
  const { rows: ings } = await db.query(ingQ, [id]);
  recipe.ingredients = ings;
  return recipe;
}

async function listRecipes(req, res) {
  try {
    const q = req.query.q;
    let queryText = `
      SELECT r.id, r.title, r.cook_time_minutes, r.servings, r.created_at, u.username as author
      FROM recipes r
      LEFT JOIN users u ON r.user_id = u.id
    `;
    const params = [];
    if (q) {
      queryText += ` WHERE LOWER(r.title) LIKE $1`;
      params.push(`%${q.toLowerCase()}%`);
    }
    queryText += ` ORDER BY r.created_at DESC`;
    const { rows } = await db.query(queryText, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getRecipe(req, res) {
  try {
    const id = req.params.id;
    const recipe = await fetchRecipeById(id);
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
    res.json(recipe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function createRecipe(req, res) {
  const user = req.user;
  const { title, instructions, cook_time_minutes, servings, category_id, ingredients } = req.body;
  if (!title || !instructions) return res.status(400).json({ error: 'Missing fields' });

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const insertRecipe = `INSERT INTO recipes (user_id, title, instructions, cook_time_minutes, servings, category_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`;
    const { rows } = await client.query(insertRecipe, [user.id, title, instructions, cook_time_minutes || null, servings || null, category_id || null]);
    const recipe = rows[0];

    // ingredients: array of { name, amount }
    if (Array.isArray(ingredients)) {
      for (const ing of ingredients) {
        // upsert ingredient by name
        const upsertIng = `INSERT INTO ingredients (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = ingredients.name RETURNING id`;
        const { rows: ingRows } = await client.query(upsertIng, [ing.name.trim()]);
        const ingId = ingRows[0].id;
        await client.query(`INSERT INTO recipe_ingredients (recipe_id, ingredient_id, amount) VALUES ($1,$2,$3)`, [recipe.id, ingId, ing.amount || null]);
      }
    }

    await client.query('COMMIT');
    const full = await fetchRecipeById(recipe.id);
    res.status(201).json(full);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Could not create recipe' });
  } finally {
    client.release();
  }
}

async function updateRecipe(req, res) {
  const user = req.user;
  const id = req.params.id;
  const { title, instructions, cook_time_minutes, servings, category_id, ingredients } = req.body;

  // Check ownership
  const ownerQ = `SELECT user_id FROM recipes WHERE id = $1`;
  const { rows } = await db.query(ownerQ, [id]);
  if (!rows[0]) return res.status(404).json({ error: 'Recipe not found' });
  if (rows[0].user_id !== user.id) return res.status(403).json({ error: 'Not authorized' });

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const updateQ = `UPDATE recipes SET title=$1, instructions=$2, cook_time_minutes=$3, servings=$4, category_id=$5, updated_at=NOW() WHERE id=$6 RETURNING *`;
    await client.query(updateQ, [title, instructions, cook_time_minutes || null, servings || null, category_id || null, id]);

    if (Array.isArray(ingredients)) {
      // delete old bindings and recreate
      await client.query(`DELETE FROM recipe_ingredients WHERE recipe_id = $1`, [id]);
      for (const ing of ingredients) {
        const upsertIng = `INSERT INTO ingredients (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = ingredients.name RETURNING id`;
        const { rows: ingRows } = await client.query(upsertIng, [ing.name.trim()]);
        const ingId = ingRows[0].id;
        await client.query(`INSERT INTO recipe_ingredients (recipe_id, ingredient_id, amount) VALUES ($1,$2,$3)`, [id, ingId, ing.amount || null]);
      }
    }

    await client.query('COMMIT');
    const full = await fetchRecipeById(id);
    res.json(full);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Could not update' });
  } finally {
    client.release();
  }
}

async function deleteRecipe(req, res) {
  const user = req.user;
  const id = req.params.id;

  // Check ownership
  const ownerQ = `SELECT user_id FROM recipes WHERE id = $1`;
  const { rows } = await db.query(ownerQ, [id]);
  if (!rows[0]) return res.status(404).json({ error: 'Recipe not found' });
  if (rows[0].user_id !== user.id) return res.status(403).json({ error: 'Not authorized' });

  try {
    await db.query(`DELETE FROM recipes WHERE id = $1`, [id]);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete' });
  }
}

module.exports = {
  listRecipes,
  getRecipe,
  createRecipe,
  updateRecipe,
  deleteRecipe
};
